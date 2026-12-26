import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { log } from "@/lib/log";

/**
 * Quien llega y se va sin escribir nada no dejaba rastro, porque la sesión
 * anónima no se crea hasta que alguien envía algo. Sin ese número no se puede
 * responder a la única pregunta que decide si la demo sirve: de cada cien que
 * entran, cuántos la prueban.
 *
 * Va en dos pasos a propósito. Las cabeceras hay que leerlas durante el render
 * —Next no permite headers() dentro de after()— y la escritura en base de datos
 * va después, con la respuesta ya enviada, para no sumarle latencia a nadie.
 */

/** Rastreadores y previsualizadores de enlaces. Si cuentan, la conversión miente. */
const ROBOTS =
  /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|linkedinbot|whatsapp|telegram|discord|preview|headless|lighthouse|monitor|pingdom|curl|wget|python-requests|axios|node-fetch/i;

/**
 * Identificador de un día, no de una persona.
 *
 * Se guarda un hash de IP + navegador con una sal que cambia cada día, y nunca
 * la IP. Como la sal rota, la misma persona produce huellas distintas de un día
 * para otro: sirve para contar cuántos, no para seguir a nadie.
 *
 * La sal sale de la service role key, que ya es obligatoria y solo vive en el
 * servidor, para no añadir otra variable de entorno que alguien pueda dejar sin
 * poner y degradar esto en silencio.
 */
function huellaDelDia(ip: string, navegador: string): string {
  const hoy = new Date().toISOString().slice(0, 10);
  const sal = createHash("sha256")
    .update(`${process.env.SUPABASE_SERVICE_ROLE_KEY ?? ""}:${hoy}`)
    .digest("hex");
  return createHash("sha256").update(`${sal}:${ip}:${navegador}`).digest("hex").slice(0, 32);
}

/**
 * Lee las cabeceras y devuelve la huella, o null si no hay que contar esta
 * petición. Se llama durante el render; no toca la base de datos.
 */
export async function huellaDeLaVisita(): Promise<string | null> {
  try {
    const cabeceras = await headers();
    const navegador = cabeceras.get("user-agent") ?? "";
    if (!navegador || ROBOTS.test(navegador)) return null;

    // En Vercel la IP real es la primera de x-forwarded-for; el resto son proxies.
    const ip =
      cabeceras.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      cabeceras.get("x-real-ip") ||
      "";
    if (!ip) return null;

    return huellaDelDia(ip, navegador);
  } catch (error) {
    log.error("visita_no_leida", error);
    return null;
  }
}

/**
 * Anota la visita. Pensada para after(), así que corre con la respuesta ya
 * enviada. No lanza nunca: perder una visita es un dato menos, pero romper la
 * portada por una métrica sería absurdo.
 */
export async function registrarVisita(huella: string): Promise<void> {
  try {
    const admin = createAdminClient();
    const { error } = await admin.rpc("anotar_visita", { p_huella: huella });
    if (error) log.error("visita_no_anotada", error);
  } catch (error) {
    log.error("visita_no_anotada", error);
  }
}
