"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChartNoAxesColumn, CodeXml, LogOut, Menu, Plus, X } from "lucide-react";
import type { ConversationSummary } from "@/lib/conversations";
import { CardlyLogo } from "@/components/CardlyLogo";
import { ConversationItem } from "@/components/ConversationItem";
import { signOut } from "@/app/login/actions";

/**
 * En pantallas anchas es una columna fija; por debajo de `md` se convierte en un
 * cajón que se abre desde el botón de la esquina.
 *
 * El estado vive aquí y no en el layout para no tener que convertir el layout en
 * componente de cliente solo por esto.
 */
export function Sidebar({
  conversations,
  userEmail,
  esDelEquipo,
}: {
  conversations: ConversationSummary[];
  /** null cuando quien mira es un visitante de la demo, con sesión anónima o sin ninguna. */
  userEmail: string | null;
  esDelEquipo: boolean;
}) {
  const [abierta, setAbierta] = useState(false);
  const pathname = usePathname();
  const [pathnameAnterior, setPathnameAnterior] = useState(pathname);

  // Al cambiar de conversación en móvil, el cajón se queda tapando el chat.
  // Se ajusta durante el render y no en un efecto: así React lo resuelve en la
  // misma pasada, sin un repintado intermedio con el cajón todavía abierto.
  if (pathname !== pathnameAnterior) {
    setPathnameAnterior(pathname);
    setAbierta(false);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierta(true)}
        aria-label="Abrir el menú de conversaciones"
        aria-expanded={abierta}
        className="fixed left-3 top-3 z-50 grid size-9 place-items-center rounded-full bg-surface-strong text-neutral-600 shadow-sm ring-1 ring-border-subtle md:hidden dark:text-neutral-300"
      >
        <Menu className="size-4" />
      </button>

      {abierta && (
        <div
          onClick={() => setAbierta(false)}
          aria-hidden
          className="fixed inset-0 z-40 bg-black/40 md:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex h-dvh w-72 shrink-0 flex-col border-r border-border-subtle bg-surface transition-transform duration-200 md:static md:h-full md:translate-x-0 ${
          abierta ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* La acción principal de Cardly es escribir en el cuadro de texto, no
            abrir una conversación. Cuando «Nueva conversación» era una píldora
            naranja a todo ancho, lo que más pesaba en pantalla era lo segundo.
            Aquí es un «+» con etiqueta accesible y rótulo al pasar por encima:
            discreto, pero no una adivinanza. */}
        <div className="flex items-center gap-2 px-4 pb-3 pt-4">
          <Link href="/" className="flex items-center gap-2 text-sm font-semibold">
            <CardlyLogo size={24} />
            Cardly
          </Link>
          <Link
            href="/"
            aria-label="Nueva conversación"
            title="Nueva conversación"
            className="ml-auto grid size-8 place-items-center rounded-full text-muted transition-colors hover:bg-black/5 hover:text-foreground dark:hover:bg-white/10"
          >
            <Plus className="size-4" />
          </Link>
          <button
            type="button"
            onClick={() => setAbierta(false)}
            aria-label="Cerrar el menú"
            className="grid size-8 place-items-center rounded-full text-muted transition-colors hover:bg-black/5 md:hidden dark:hover:bg-white/10"
          >
            <X className="size-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-2">
          {conversations.map((conversation) => (
            <ConversationItem key={conversation.id} conversation={conversation} />
          ))}
          {conversations.length === 0 && (
            <p className="px-3 py-2 text-sm text-muted">Aún no hay conversaciones.</p>
          )}
        </nav>

        <div className="border-t border-border-subtle p-3">
          {userEmail ? (
            <div className="flex items-center gap-2">
              {esDelEquipo && (
                <Link
                  href="/admin"
                  aria-label="Uso y coste"
                  title="Uso y coste"
                  className="grid size-8 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-black/5 hover:text-foreground dark:hover:bg-white/10"
                >
                  <ChartNoAxesColumn className="size-4" />
                </Link>
              )}
              <p className="min-w-0 flex-1 truncate text-xs text-muted">{userEmail}</p>
              <form action={signOut}>
                <button
                  type="submit"
                  aria-label="Cerrar sesión"
                  title="Cerrar sesión"
                  className="grid size-8 place-items-center rounded-full text-muted transition-colors hover:bg-black/5 hover:text-foreground dark:hover:bg-white/10"
                >
                  <LogOut className="size-4" />
                </button>
              </form>
            </div>
          ) : (
            <div className="space-y-1.5 text-xs leading-relaxed text-muted">
              <p>
                Estás probando la demo pública.{" "}
                <Link href="/login" className="underline underline-offset-2 hover:text-foreground">
                  Entrar con una cuenta
                </Link>
              </p>
              <a
                href="https://github.com/daniel-deniz/cardly"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 underline underline-offset-2 hover:text-foreground"
              >
                <CodeXml className="size-3.5" />
                Ver el código
              </a>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
