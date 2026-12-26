"use client";

import { useActionState } from "react";
import Link from "next/link";
import { CardlyLogo } from "@/components/CardlyLogo";
import { signIn } from "./actions";

export default function LoginPage() {
  const [state, formAction, pending] = useActionState(signIn, { error: "" });

  return (
    <main className="flex min-h-screen items-center justify-center bg-surface px-4">
      <form
        action={formAction}
        className="w-full max-w-sm space-y-4 rounded-2xl border border-border-subtle bg-surface-strong p-8 shadow-sm"
      >
        <div className="flex flex-col items-center gap-3 text-center">
          <CardlyLogo size={64} />
          <div>
            <h1 className="text-xl font-semibold">Cardly</h1>
            {/* Quien llega aquí desde la demo va a buscar un «crear cuenta» que
                no existe. Más vale decírselo y devolverlo a donde sí puede
                hacer algo, igual que en el panel del límite. */}
            <p className="text-sm text-muted">
              Las cuentas son del equipo y se dan de alta a mano. Para probar
              Cardly no hace falta ninguna.
            </p>
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="email" className="text-sm font-medium">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            className="w-full rounded-lg border border-border-subtle bg-background px-3 py-2 text-sm outline-none focus:border-brand-400"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="password" className="text-sm font-medium">
            Contraseña
          </label>
          <input
            id="password"
            name="password"
            type="password"
            required
            className="w-full rounded-lg border border-border-subtle bg-background px-3 py-2 text-sm outline-none focus:border-brand-400"
          />
        </div>

        {state?.error && (
          <p className="text-sm text-red-600" role="alert">
            {state.error}
          </p>
        )}

        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-700 disabled:opacity-50"
        >
          {pending ? "Entrando…" : "Entrar"}
        </button>

        <p className="text-center text-xs text-muted">
          <Link href="/" className="underline underline-offset-2 hover:text-foreground">
            Volver a la demo
          </Link>
        </p>
      </form>
    </main>
  );
}
