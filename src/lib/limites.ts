/**
 * Límites y contabilidad de la demo pública.
 *
 * Cardly está abierto a cualquiera y la factura de OpenAI la paga una tarjeta
 * personal con un techo de 20 €/mes, así que el presupuesto no se protege con
 * una sola medida sino en embudo:
 *
 *   1. Supabase limita las altas anónimas a 30/hora por IP (supabase/config.toml).
 *   2. Cuota por visitante y día.                        <- aquí
 *   3. Tope de gasto global diario, con el coste real.   <- aquí
 *   4. Topes duros de tamaño por petición.               <- aquí
 *   5. Límite de gasto en el panel de OpenAI, como red por si algo de lo
 *      anterior tiene un fallo.
 *
 * Reparto: se opera contra 18 $/mes (20 € ≈ 21-22 $, menos margen), es decir
 * 0,60 $/día. A ~0,026 $ la sesión de dos turnos eso da unas 23 sesiones o 48
 * tarjetas sueltas al día.
 */

export const LIMITES = {
  /** Generaciones por visitante y día. */
  generacionesPorDia: 3,
  /** Mensajes por conversación: una tarjeta más tres refinamientos. */
  mensajesPorConversacion: 8,
  /** Caracteres por mensaje (~400 tokens, de sobra para describir un bug). */
  caracteresPorMensaje: 1500,
  /** Medimos 240 tokens en una tarjeta real; 700 da margen sin dejar la puerta abierta. */
  maxOutputTokens: 700,
  /** Tope de gasto diario de la demo, en millonésimas de dólar. */
  costeGlobalDiarioMicros: 600_000,
} as const;

/**
 * Prefijo con el que la ruta marca un 429 de cuota, para que el cliente pueda
 * distinguirlo de un error de verdad y enseñar otra cosa.
 *
 * Va en una constante compartida y no en una cadena suelta en cada lado: si el
 * texto cambiara solo en uno, el límite volvería a salir como error rojo y
 * nadie se enteraría hasta verlo en producción.
 */
export const MARCA_CUOTA = {
  personal: "[cuota:personal] ",
  global: "[cuota:global] ",
} as const;

export type MotivoDeCuota = keyof typeof MARCA_CUOTA;

/**
 * Precios en dólares por millón de tokens, tal y como los publica OpenAI
 * (developers.openai.com/api/docs/pricing, consultado el 2026-12-26).
 *
 * Son las tarifas de contexto corto. Por encima de 272K tokens de entrada OpenAI
 * aplica tarifa larga, pero los topes de arriba dejan cada petición en unos
 * pocos miles de tokens, así que ese tramo no se alcanza.
 */
const PRECIOS: Record<string, { entrada: number; cacheada: number; salida: number }> = {
  "gpt-5.5": { entrada: 5, cacheada: 0.5, salida: 30 },
  "gpt-5.4": { entrada: 2.5, cacheada: 0.25, salida: 15 },
  "gpt-5.4-mini": { entrada: 0.75, cacheada: 0.075, salida: 4.5 },
  "gpt-5.4-nano": { entrada: 0.2, cacheada: 0.02, salida: 1.25 },
};

export type Consumo = {
  inputTokens: number;
  cachedInputTokens: number;
  outputTokens: number;
};

/**
 * Coste en millonésimas de dólar. Como el precio viene por millón de tokens,
 * `tokens * precio` ya sale en micros sin dividir por nada.
 *
 * `cachedInputTokens` es la parte cacheada de `inputTokens`, no se suma aparte:
 * hay que descontarla para no cobrarla dos veces.
 */
export function costeEnMicros(modelo: string, consumo: Consumo): number {
  const precio = PRECIOS[modelo];
  if (!precio) {
    // Un modelo sin tarifa conocida se contabiliza con la más cara que tenemos,
    // para que un despiste al cambiar OPENAI_MODEL no abra el grifo en silencio.
    console.warn(`[Cardly] sin precio conocido para "${modelo}", se tarifa como gpt-5.5`);
    return costeEnMicros("gpt-5.5", consumo);
  }

  const entradaSinCachear = Math.max(0, consumo.inputTokens - consumo.cachedInputTokens);

  return Math.round(
    entradaSinCachear * precio.entrada +
      consumo.cachedInputTokens * precio.cacheada +
      consumo.outputTokens * precio.salida
  );
}

/** Para enseñar cifras en euros sin arrastrar el tipo de cambio por el código. */
export function microsADolares(micros: number): number {
  return micros / 1_000_000;
}

export const MODELO = process.env.OPENAI_MODEL ?? "gpt-5.5";
