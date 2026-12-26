import Link from "next/link";
import { CodeXml, LogIn } from "lucide-react";
import type { MotivoDeCuota } from "@/lib/limites";

/**
 * Lo que se ve al agotar la cuota.
 *
 * Antes esto salía en la caja roja de error, y es justo lo contrario de lo que
 * es: llegar al tope no es un fallo, es el producto haciendo lo que se diseñó
 * que hiciera. Pintarlo de rojo le dice a alguien que acaba de ver que Cardly
 * funciona que algo se ha roto.
 *
 * Además es el único instante en que hay atención garantizada: ha escrito, ha
 * leído la tarjeta y ha vuelto a por otra. Un callejón sin salida desaprovecha
 * justo ese momento.
 */
export function LimiteAlcanzado({
  motivo,
  mensaje,
  esVisitante,
}: {
  motivo: MotivoDeCuota;
  mensaje: string;
  esVisitante: boolean;
}) {
  const titulo =
    motivo === "global"
      ? "La demo ha agotado su cupo de hoy"
      : "Has usado tus tarjetas de hoy";

  return (
    <div
      role="status"
      className="rounded-2xl border border-brand-200 bg-brand-50 p-5 dark:border-brand-700/50 dark:bg-brand-700/10"
    >
      <p className="text-sm font-semibold">{titulo}</p>
      <p className="mt-1.5 text-sm text-muted">{mensaje}</p>

      <p className="mt-3 text-sm text-muted">
        {motivo === "global"
          ? "Cardly es una demo abierta y la factura la paga una tarjeta personal, así que tiene un tope de gasto diario. Se reinicia mañana."
          : "El tope existe porque la demo está abierta a cualquiera y la pago yo. Un equipo que despliega Cardly con su propia clave no tiene límite."}
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          href="https://github.com/daniel-deniz/cardly"
          className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-700"
        >
          <CodeXml className="size-4" />
          Ver cómo está hecho
        </Link>
        {esVisitante && (
          <Link
            href="/login"
            className="inline-flex items-center gap-2 rounded-full border border-border-subtle px-3.5 py-2 text-sm transition-colors hover:bg-surface"
          >
            <LogIn className="size-4" />
            Entrar con una cuenta
          </Link>
        )}
      </div>
    </div>
  );
}
