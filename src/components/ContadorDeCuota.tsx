import type { Restantes } from "@/lib/cuota";
import { LIMITES } from "@/lib/limites";

/**
 * Enseña cuántas tarjetas le quedan al visitante.
 *
 * Es deliberado que esté siempre a la vista: un límite que se explica se percibe
 * como parte del diseño, mientras que uno que salta sin avisar parece que la
 * aplicación se ha roto.
 */
export function ContadorDeCuota({ restantes }: { restantes: Restantes }) {
  if (restantes.tipo !== "contador") return null;

  const agotado = restantes.quedan === 0;

  return (
    <span
      title={`La demo incluye ${LIMITES.generacionesPorDia} tarjetas al día por visitante`}
      className={`shrink-0 rounded-full border px-2.5 py-1 text-xs tabular-nums ${
        agotado
          ? "border-red-300 text-red-700 dark:border-red-900/60 dark:text-red-300"
          : "border-border-subtle text-neutral-500"
      }`}
    >
      {agotado ? (
        "Sin tarjetas por hoy"
      ) : (
        <>
          {restantes.quedan}
          <span className="hidden sm:inline"> de {LIMITES.generacionesPorDia}</span>
          <span className="sr-only"> tarjetas restantes hoy</span>
        </>
      )}
    </span>
  );
}
