import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/**
 * Cliente con la service role key: salta el RLS.
 *
 * Solo para escribir la contabilidad de consumo. `usage_events` no tiene
 * políticas de escritura a propósito —si un visitante pudiera tocar sus filas se
 * reiniciaría la cuota él solo—, así que las inserciones tienen que venir por
 * aquí. Nunca se usa para leer ni escribir datos de conversación: para eso está
 * el cliente de sesión, que sí pasa por RLS.
 *
 * Este módulo no debe importarse jamás desde un componente de cliente.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error(
      "Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY: sin ellas no se puede llevar la cuenta del gasto."
    );
  }

  return createSupabaseClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
