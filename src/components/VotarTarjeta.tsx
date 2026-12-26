"use client";

import { useState, useTransition } from "react";
import { ThumbsDown, ThumbsUp } from "lucide-react";
import { votarTarjeta } from "@/app/(app)/feedback";

type Voto = "util" | "no-util" | null;

/**
 * Pulgares bajo cada tarjeta.
 *
 * Sin esto, el prompt solo se puede mejorar por intuición: no hay forma de
 * saber qué tarjetas sirven. Es la pieza más barata de todas y la que da el
 * dato que falta.
 */
export function VotarTarjeta({ messageId }: { messageId: string }) {
  const [voto, setVoto] = useState<Voto>(null);
  const [, startTransition] = useTransition();

  const votar = (util: boolean) => {
    const nuevo: Voto = util ? "util" : "no-util";
    // Optimista: el voto es irrelevante para el usuario, lo que no puede pasar
    // es que el botón se quede pensando.
    setVoto(nuevo);
    startTransition(async () => {
      const { ok } = await votarTarjeta(messageId, util);
      if (!ok) setVoto(null);
    });
  };

  const clase = (activo: boolean) =>
    `rounded-md p-1 transition-colors ${
      activo
        ? "text-brand-600 dark:text-brand-400"
        : "text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
    }`;

  return (
    <div className="flex items-center gap-0.5">
      <button
        type="button"
        onClick={() => votar(true)}
        aria-pressed={voto === "util"}
        aria-label="Esta tarjeta me sirve"
        title="Me sirve"
        className={clase(voto === "util")}
      >
        <ThumbsUp className="size-3.5" />
      </button>

      <button
        type="button"
        onClick={() => votar(false)}
        aria-pressed={voto === "no-util"}
        aria-label="Esta tarjeta no me sirve"
        title="No me sirve"
        className={clase(voto === "no-util")}
      >
        <ThumbsDown className="size-3.5" />
      </button>
    </div>
  );
}
