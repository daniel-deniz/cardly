import Link from "next/link";
import { CardlyAvatar } from "@/components/CardlyAvatar";

/**
 * Cubre tanto una conversación que no existe como una página a la que no se
 * tiene acceso (el panel de uso, sin ir más lejos), así que el texto no habla
 * de conversaciones: responder "no existe" a quien no tiene acceso es también
 * lo que evita confirmarle que la ruta está ahí.
 */
export default function NotFound() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center">
      <CardlyAvatar size={64} />
      <div>
        <p className="text-base font-semibold">Aquí no hay nada</p>
        <p className="mx-auto mt-2 max-w-sm text-balance text-sm text-neutral-500">
          Puede que se haya borrado, que el enlace sea de otra persona o que no tengas acceso.
        </p>
      </div>
      <Link
        href="/"
        className="rounded-full bg-brand-500 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-600"
      >
        Empezar una conversación nueva
      </Link>
    </div>
  );
}
