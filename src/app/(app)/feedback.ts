"use server";

import { createClient } from "@/lib/supabase/server";
import { PROMPT_VERSION } from "@/lib/prompt";
import { log } from "@/lib/log";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Guarda si una tarjeta ha sido útil.
 *
 * Es lo único que permite mejorar el prompt con datos en vez de por intuición,
 * y por eso se guarda junto a la versión del prompt con la que se generó: así
 * se puede comparar una versión con la siguiente.
 *
 * El RLS limita el voto a tarjetas de conversaciones propias, así que no hace
 * falta comprobar aquí de quién es el mensaje.
 */
export async function votarTarjeta(messageId: string, util: boolean) {
  if (!UUID.test(messageId)) return { ok: false };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { ok: false };

  const { error } = await supabase.from("feedback").upsert(
    {
      message_id: messageId,
      user_id: user.id,
      util,
      prompt_version: PROMPT_VERSION,
    },
    { onConflict: "message_id,user_id" }
  );

  if (error) {
    log.error("voto_no_guardado", error);
    return { ok: false };
  }

  return { ok: true };
}
