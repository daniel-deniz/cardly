import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { LIMITES, MODELO, costeEnMicros, type Consumo, type MotivoDeCuota } from "@/lib/limites";
import { log } from "@/lib/log";
import { PROMPT_VERSION } from "@/lib/prompt";

export type EstadoDeCuota = {
  generacionesHoy: number;
  costeGlobalHoyMicros: number;
  esDelEquipo: boolean;
};

export type Veredicto =
  | { permitido: true; restantes: number | null }
  | { permitido: false; motivo: string; restantes: number; codigo: MotivoDeCuota };

/** Una sola consulta: gasto propio del día, gasto global de la demo y si eres del equipo. */
export async function consultarCuota(
  supabase: SupabaseClient
): Promise<EstadoDeCuota> {
  const { data, error } = await supabase.rpc("estado_de_cuota").maybeSingle<{
    generaciones_hoy: number;
    coste_global_hoy_micros: number;
    es_del_equipo: boolean;
  }>();

  if (error || !data) {
    // Si no se puede comprobar la cuota NO se genera: ante la duda, no gastar.
    log.error("cuota_no_consultada", error);
    throw new Error("No se pudo comprobar el límite de uso.");
  }

  return {
    generacionesHoy: data.generaciones_hoy,
    costeGlobalHoyMicros: Number(data.coste_global_hoy_micros),
    esDelEquipo: data.es_del_equipo,
  };
}

/** Versión para Server Components, que crean su propio cliente de sesión. */
export async function consultarCuotaDelUsuario(): Promise<EstadoDeCuota> {
  return consultarCuota(await createClient());
}

export function evaluarCuota(estado: EstadoDeCuota): Veredicto {
  // Las cuentas del equipo no pasan por el tope de la demo: un día viral no
  // puede dejar a Daniel sin su propia herramienta.
  if (estado.esDelEquipo) return { permitido: true, restantes: null };

  if (estado.costeGlobalHoyMicros >= LIMITES.costeGlobalDiarioMicros) {
    return {
      permitido: false,
      restantes: 0,
      codigo: "global",
      motivo:
        "La demo ha alcanzado su límite de uso por hoy. Vuelve mañana y podrás generar más tarjetas.",
    };
  }

  const restantes = Math.max(0, LIMITES.generacionesPorDia - estado.generacionesHoy);

  if (restantes === 0) {
    return {
      permitido: false,
      restantes: 0,
      codigo: "personal",
      motivo: `Has usado las ${LIMITES.generacionesPorDia} tarjetas que incluye la demo por hoy. Vuelve mañana.`,
    };
  }

  return { permitido: true, restantes };
}

/**
 * Anota el consumo real. Va con la service role key porque `usage_events` no
 * admite escrituras desde la sesión del usuario.
 *
 * No lanza: si la anotación falla, la tarjeta ya se ha entregado y romper la
 * respuesta no arreglaría nada. Se registra el fallo para que se vea en los logs.
 */
export async function registrarConsumo({
  userId,
  conversationId,
  isAnonymous,
  consumo,
}: {
  userId: string;
  conversationId: string;
  isAnonymous: boolean;
  consumo: Consumo;
}): Promise<void> {
  try {
    const admin = createAdminClient();
    const { error } = await admin.from("usage_events").insert({
      user_id: userId,
      conversation_id: conversationId,
      is_anonymous: isAnonymous,
      model: MODELO,
      input_tokens: consumo.inputTokens,
      cached_input_tokens: consumo.cachedInputTokens,
      output_tokens: consumo.outputTokens,
      cost_micros: costeEnMicros(MODELO, consumo),
      prompt_version: PROMPT_VERSION,
    });

    if (error) log.error("consumo_no_anotado", error);
  } catch (error) {
    log.error("consumo_no_anotado", error);
  }
}

export type Restantes =
  | { tipo: "contador"; quedan: number }
  | { tipo: "sin-limite" }
  | { tipo: "desconocido" };

/**
 * Lo que necesita la cabecera para enseñar "te quedan N de 3".
 *
 * Un límite que se explica se percibe como diseño; uno que salta sin avisar,
 * como una aplicación rota.
 */
export async function restantesDelVisitante(): Promise<Restantes> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Todavía no ha escrito nada, así que aún no tiene sesión ni ha gastado nada.
  if (!user) return { tipo: "contador", quedan: LIMITES.generacionesPorDia };

  try {
    const veredicto = evaluarCuota(await consultarCuota(supabase));
    if (veredicto.permitido && veredicto.restantes === null) return { tipo: "sin-limite" };
    return { tipo: "contador", quedan: veredicto.restantes ?? 0 };
  } catch {
    // Si no se puede consultar, mejor no enseñar un número inventado.
    return { tipo: "desconocido" };
  }
}
