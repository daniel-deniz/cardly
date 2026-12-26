/**
 * Trazas en una línea de JSON.
 *
 * Hasta ahora solo había console.error sueltos, con lo que en producción no
 * había forma de responder a "¿están fallando las generaciones?" ni de saber
 * cuánto se está gastando sin entrar en la base de datos.
 *
 * En JSON porque los logs de Vercel se pueden filtrar por campo: buscar
 * `evento:"generacion_bloqueada"` es inmediato, mientras que rebuscar en texto
 * libre no lo es. Sin dependencias ni proveedor externo, que para el tamaño de
 * esto sería desproporcionado.
 */

type Campos = Record<string, string | number | boolean | null | undefined>;

function emitir(nivel: "info" | "error", evento: string, campos: Campos) {
  const linea = JSON.stringify({
    t: new Date().toISOString(),
    nivel,
    evento,
    ...campos,
  });

  if (nivel === "error") console.error(linea);
  else console.log(linea);
}

export const log = {
  info: (evento: string, campos: Campos = {}) => emitir("info", evento, campos),

  error: (evento: string, error: unknown, campos: Campos = {}) =>
    emitir("error", evento, {
      ...campos,
      // Los errores no sobreviven a JSON.stringify: sale "{}".
      mensaje: error instanceof Error ? error.message : String(error),
      codigo:
        typeof error === "object" && error !== null && "code" in error
          ? String((error as { code: unknown }).code)
          : undefined,
    }),
};

/** Para no escribir nunca el id completo de un usuario en una traza. */
export function idCorto(id: string): string {
  return id.slice(0, 8);
}
