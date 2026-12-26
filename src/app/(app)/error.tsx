"use client";

import { useEffect } from "react";
import { RotateCw } from "lucide-react";
import { CardlyAvatar } from "@/components/CardlyAvatar";

/**
 * Frontera de error de la app.
 *
 * Sin esto, cualquier fallo del servidor (por ejemplo el que lanza dbError)
 * acababa en la pantalla genérica de Next, que además en producción oculta el
 * mensaje: todo el trabajo de traducir los errores de Postgres al español no
 * llegaba a verse nunca.
 */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[Cardly] fallo en la app", error);
  }, [error]);

  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center">
      <CardlyAvatar size={64} />
      <div>
        <h1 className="text-lg font-semibold">Algo ha fallado por aquí</h1>
        <p className="mx-auto mt-2 max-w-sm text-balance text-sm text-neutral-500">
          No se ha podido cargar esta pantalla. Si vuelve a pasar, recarga la página.
        </p>
      </div>

      <button
        type="button"
        onClick={reset}
        className="inline-flex items-center gap-2 rounded-full bg-brand-500 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-600"
      >
        <RotateCw className="size-4" />
        Reintentar
      </button>

      {/* El digest es lo único que permite cruzar lo que ve el usuario con la
          traza del servidor, donde sí está el error completo. */}
      {error.digest && (
        <p className="text-xs text-neutral-500">
          Referencia: <code className="font-mono">{error.digest}</code>
        </p>
      )}
    </div>
  );
}
