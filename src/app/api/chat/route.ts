import { openai } from "@ai-sdk/openai";
import { streamText, type UIMessage, type ModelMessage } from "ai";
import { createClient } from "@/lib/supabase/server";
import { SYSTEM_PROMPT, PROMPT_VERSION } from "@/lib/prompt";
import { LIMITES, MODELO, costeEnMicros, MARCA_CUOTA } from "@/lib/limites";
import { consultarCuota, evaluarCuota, registrarConsumo } from "@/lib/cuota";
import { log, idCorto } from "@/lib/log";

// Sin esto se aplica el límite por defecto de la plataforma (10 s en Vercel
// Hobby). Una tarjeta normal tarda ~4 s, pero un reintento del modelo se pasa
// y el stream se cortaría a media frase.
export const maxDuration = 60;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function textoDe(message: UIMessage): string {
  return message.parts
    .filter((part): part is Extract<typeof part, { type: "text" }> => part.type === "text")
    .map((part) => part.text)
    .join("\n")
    .trim();
}

function fallo(mensaje: string, status: number) {
  return new Response(mensaje, {
    status,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}

export async function POST(req: Request) {
  const supabase = await createClient();
  let {
    data: { user },
  } = await supabase.auth.getUser();

  // Cardly es una demo abierta: quien llega sin sesión recibe una anónima aquí,
  // en la primera petición que de verdad va a generar algo. Hacerlo en el proxy
  // dejaría un usuario tirado por cada rastreador que pasara por la portada.
  // Supabase limita estas altas a 30/hora por IP (supabase/config.toml).
  if (!user) {
    const { data, error } = await supabase.auth.signInAnonymously();

    if (error || !data.user) {
      log.error("sesion_visitante_fallida", error);
      return fallo(
        "No se ha podido abrir la sesión de la demo. Recarga la página e inténtalo de nuevo.",
        503
      );
    }

    user = data.user;
  }

  let cuerpo: { id?: unknown; messages?: unknown };
  try {
    cuerpo = await req.json();
  } catch {
    return fallo("Petición mal formada", 400);
  }

  const id = typeof cuerpo.id === "string" ? cuerpo.id : "";
  if (!UUID.test(id)) return fallo("Conversación no válida", 400);

  // Del cuerpo solo se usa el último mensaje del usuario. El resto del historial
  // se reconstruye desde la base de datos: si se usara el que manda el cliente,
  // cualquiera podría inflarlo a su antojo (el coste lo paga una tarjeta
  // personal) o inventarse turnos de asistente previos para condicionar la
  // generación. El cliente propone, la base de datos manda.
  const mensajesDelCliente = Array.isArray(cuerpo.messages)
    ? (cuerpo.messages as UIMessage[])
    : [];
  const ultimo = mensajesDelCliente[mensajesDelCliente.length - 1];
  const textoDelUsuario = ultimo?.role === "user" ? textoDe(ultimo) : "";

  if (!textoDelUsuario) return fallo("No hay nada que convertir en tarjeta", 400);

  if (textoDelUsuario.length > LIMITES.caracteresPorMensaje) {
    return fallo(
      `El mensaje es demasiado largo (máximo ${LIMITES.caracteresPorMensaje} caracteres). Resúmelo un poco y vuelve a enviarlo.`,
      413
    );
  }

  // La cuota se comprueba antes de llamar al modelo, que es lo que cuesta dinero.
  let veredicto;
  try {
    veredicto = evaluarCuota(await consultarCuota(supabase));
  } catch {
    return fallo("No se pudo comprobar el límite de uso. Inténtalo en un minuto.", 503);
  }

  if (!veredicto.permitido) {
    log.info("generacion_bloqueada", {
      usuario: idCorto(user.id),
      anonimo: user.is_anonymous ?? false,
      motivo: veredicto.motivo,
    });
    return fallo(MARCA_CUOTA[veredicto.codigo] + veredicto.motivo, 429);
  }

  // RLS hace que la conversación de otro usuario sea indistinguible de una que
  // no existe, así que esto no filtra nada.
  const { data: existente } = await supabase
    .from("conversations")
    .select("id")
    .eq("id", id)
    .maybeSingle();

  if (!existente) {
    const { error } = await supabase.from("conversations").insert({
      id,
      user_id: user.id,
      title: textoDelUsuario.slice(0, 60),
    });

    if (error) {
      // 23505 = ya hay una fila con ese id que el RLS nos oculta, es decir, es de
      // otra persona. Se responde igual que si no existiera.
      if (error.code === "23505") return fallo("Conversación no válida", 400);
      log.error("conversacion_no_creada", error, { conversacion: idCorto(id) });
      return fallo("No se pudo crear la conversación", 500);
    }
  }

  const { data: historial, error: errorHistorial } = await supabase
    .from("messages")
    .select("role, content")
    .eq("conversation_id", id)
    .order("created_at", { ascending: true });

  if (errorHistorial) {
    log.error("historial_no_leido", errorHistorial, { conversacion: idCorto(id) });
    return fallo("No se pudo recuperar la conversación", 500);
  }

  const turnosPrevios = historial ?? [];

  if (turnosPrevios.length >= LIMITES.mensajesPorConversacion) {
    return fallo(
      "Esta conversación ha llegado a su límite. Abre una nueva para seguir generando tarjetas.",
      429
    );
  }

  const { error: errorMensaje } = await supabase
    .from("messages")
    .insert({ conversation_id: id, role: "user", content: textoDelUsuario });

  if (errorMensaje) {
    log.error("mensaje_no_guardado", errorMensaje, { conversacion: idCorto(id) });
    return fallo("No se pudo guardar tu mensaje", 500);
  }

  const contexto: ModelMessage[] = [
    ...turnosPrevios.map((turno) => ({
      role: turno.role as "user" | "assistant",
      content: turno.content,
    })),
    { role: "user", content: textoDelUsuario },
  ];

  const arrancado = Date.now();
  // El id de la tarjeta se decide aquí y se le da al cliente como id del mensaje,
  // para que pueda votarla sin tener que adivinar con qué fila se corresponde.
  const idRespuesta = crypto.randomUUID();

  const resultado = streamText({
    model: openai(MODELO),
    system: SYSTEM_PROMPT,
    messages: contexto,
    maxOutputTokens: LIMITES.maxOutputTokens,
  });

  const anotarConsumo = async () => {
    const consumo = await resultado.totalUsage;
    const entrada = consumo.inputTokens ?? 0;
    const salida = consumo.outputTokens ?? 0;

    log.info("generacion_completada", {
      conversacion: idCorto(id),
      anonimo: user.is_anonymous ?? false,
      turno: turnosPrevios.length / 2 + 1,
      modelo: MODELO,
      entrada,
      salida,
      prompt: PROMPT_VERSION,
      micros: costeEnMicros(MODELO, {
        inputTokens: entrada,
        cachedInputTokens: 0,
        outputTokens: salida,
      }),
      ms: Date.now() - arrancado,
    });

    await registrarConsumo({
      userId: user.id,
      conversationId: id,
      isAnonymous: user.is_anonymous ?? false,
      consumo: {
        inputTokens: consumo.inputTokens ?? 0,
        // El SDK no expone aquí la parte cacheada de la entrada, así que se
        // tarifa toda a precio completo. Sobreestima, que para un control de
        // presupuesto es el lado seguro en el que equivocarse.
        cachedInputTokens: 0,
        outputTokens: consumo.outputTokens ?? 0,
      },
    });
  };

  return resultado.toUIMessageStreamResponse({
    originalMessages: mensajesDelCliente,
    generateMessageId: () => idRespuesta,
    // Sin esto el fallo viaja como un stream vacío con HTTP 200 y el usuario no ve nada.
    onError: (error) => {
      log.error("generacion_fallida", error, { conversacion: idCorto(id) });
      return "No se ha podido generar la tarjeta. Inténtalo de nuevo en un momento.";
    },
    // Mantiene el stream drenándose en el servidor aunque el visitante cierre la
    // pestaña: si no, al abortar no se llega a onFinish y la conversación se
    // queda con la pregunta y sin respuesta, y el gasto sin anotar.
    consumeSseStream: ({ stream }) => {
      void stream.pipeTo(new WritableStream()).catch(() => {});
    },
    onFinish: async ({ responseMessage }) => {
      // El gasto se anota siempre: los tokens se han consumido aunque nadie
      // llegara a leer la respuesta.
      await anotarConsumo();

      // Lo que ya se había generado se guarda aunque el visitante parase o
      // cerrase la pestaña: es lo que vio en pantalla, y que al recargar
      // desapareciera sería más raro que una tarjeta a medias. Además deja la
      // conversación coherente, sin una pregunta sin respuesta.
      const texto = textoDe(responseMessage);
      if (!texto) return;

      const { error } = await supabase
        .from("messages")
        .insert({ id: idRespuesta, conversation_id: id, role: "assistant", content: texto });

      if (error) log.error("respuesta_no_guardada", error, { conversacion: idCorto(id) });
      // updated_at lo mueve el trigger conversations_tocar_updated_at.
    },
  });
}
