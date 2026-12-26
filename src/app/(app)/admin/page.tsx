import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { LIMITES } from "@/lib/limites";
import { PROMPT_VERSION } from "@/lib/prompt";

export const metadata = { robots: { index: false, follow: false } };

type FilaDeUso = {
  dia: string;
  generaciones: number;
  generaciones_anonimas: number;
  coste_micros: number;
  visitantes: number;
  vistas: number;
};

type FilaDeFeedback = {
  prompt_version: string;
  utiles: number;
  no_utiles: number;
};

const dolares = (micros: number) => (micros / 1_000_000).toFixed(3);

/**
 * Panel de uso y coste.
 *
 * Responde a la pregunta que de verdad decide si esto sobrevive: cuánta gente
 * lo usa y cuánto cuesta al mes. Sin esto solo se puede responder entrando en
 * la base de datos.
 *
 * Las funciones de resumen fallan si quien pregunta no está en team_members, y
 * eso es lo que protege la página: aquí solo se traduce ese fallo a un 404 para
 * no confirmar siquiera que la ruta existe.
 */
export default async function AdminPage() {
  const supabase = await createClient();

  const [uso, feedback] = await Promise.all([
    supabase.rpc("resumen_de_uso", { dias: 14 }),
    supabase.rpc("resumen_de_feedback"),
  ]);

  if (uso.error || feedback.error) notFound();

  const dias = (uso.data ?? []) as FilaDeUso[];
  const votos = (feedback.data ?? []) as FilaDeFeedback[];

  const hoy = dias.at(-1);
  const totalMicros = dias.reduce((suma, dia) => suma + Number(dia.coste_micros), 0);
  const totalGeneraciones = dias.reduce((suma, dia) => suma + Number(dia.generaciones), 0);
  const totalVisitantes = dias.reduce((suma, dia) => suma + Number(dia.visitantes), 0);
  const totalDeVisitantes = dias.reduce(
    (suma, dia) => suma + Number(dia.generaciones_anonimas),
    0
  );
  /* La pregunta que decide si la demo sirve: de cada cien que entran, cuántos
     llegan a pedir una tarjeta. El gasto dice si sobrevive; esto, si merece la
     pena que sobreviva.
     Solo cuentan las generaciones de visitante: si entraran también las del
     equipo, usar Cardly uno mismo inflaría la conversión y el número dejaría
     de medir la demo. */
  const conversion =
    totalVisitantes === 0 ? null : (totalDeVisitantes / totalVisitantes) * 100;
  // Lo que costaría un mes al ritmo de estas dos semanas.
  const proyeccionMensual = (totalMicros / dias.length) * 30;

  return (
    <div className="h-full overflow-y-auto px-4 py-6 md:px-8">
      <div className="mx-auto max-w-3xl space-y-8">
        <header className="pl-10 md:pl-0">
          <h1 className="text-xl font-semibold">Uso y coste</h1>
          <p className="mt-1 text-sm text-muted">
            Últimos 14 días. Prompt en uso: <code className="font-mono">{PROMPT_VERSION}</code>
          </p>
        </header>

        <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Dato
            titulo="Hoy"
            valor={`${dolares(Number(hoy?.coste_micros ?? 0))} $`}
            pie={`de ${dolares(LIMITES.costeGlobalDiarioMicros)} $ de tope`}
          />
          <Dato titulo="14 días" valor={`${dolares(totalMicros)} $`} pie={`${totalGeneraciones} ${totalGeneraciones === 1 ? "tarjeta" : "tarjetas"}`} />
          <Dato
            titulo="Proyección mensual"
            valor={`${dolares(proyeccionMensual)} $`}
            pie="a este ritmo"
          />
          <Dato
            titulo="Conversión"
            valor={conversion === null ? "—" : `${Math.round(conversion)} %`}
            pie={`${totalDeVisitantes} de ${totalVisitantes} visitantes`}
          />
        </section>

        <section>
          <h2 className="mb-2 text-sm font-semibold">Por día</h2>
          <div className="overflow-x-auto rounded-xl border border-border-subtle">
            <table className="w-full text-sm">
              <thead className="bg-surface text-left text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-3 py-2 font-medium">Día</th>
                  <th className="px-3 py-2 text-right font-medium">Visitantes</th>
                  <th className="px-3 py-2 text-right font-medium">Tarjetas</th>
                  <th className="px-3 py-2 text-right font-medium">Conversión</th>
                  <th className="px-3 py-2 text-right font-medium">Coste</th>
                </tr>
              </thead>
              <tbody>
                {dias.map((dia) => (
                  <tr key={dia.dia} className="border-t border-border-subtle">
                    <td className="px-3 py-2 tabular-nums">{dia.dia}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{dia.visitantes}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{dia.generaciones}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-muted">
                      {Number(dia.visitantes) === 0
                        ? "—"
                        : `${Math.round(
                            (Number(dia.generaciones_anonimas) / Number(dia.visitantes)) * 100
                          )} %`}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {dolares(Number(dia.coste_micros))} $
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h2 className="mb-2 text-sm font-semibold">Calidad por versión del prompt</h2>
          {votos.length === 0 ? (
            <p className="rounded-xl border border-border-subtle px-3 py-4 text-sm text-muted">
              Todavía no ha votado nadie ninguna tarjeta.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border-subtle">
              <table className="w-full text-sm">
                <thead className="bg-surface text-left text-xs uppercase tracking-wide text-muted">
                  <tr>
                    <th className="px-3 py-2 font-medium">Versión</th>
                    <th className="px-3 py-2 text-right font-medium">Sirven</th>
                    <th className="px-3 py-2 text-right font-medium">No sirven</th>
                    <th className="px-3 py-2 text-right font-medium">Acierto</th>
                  </tr>
                </thead>
                <tbody>
                  {votos.map((fila) => {
                    const total = Number(fila.utiles) + Number(fila.no_utiles);
                    return (
                      <tr key={fila.prompt_version} className="border-t border-border-subtle">
                        <td className="px-3 py-2 font-mono text-xs">
                          {fila.prompt_version}
                          {fila.prompt_version === PROMPT_VERSION && (
                            <span className="ml-2 text-muted">(en uso)</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">{fila.utiles}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{fila.no_utiles}</td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {total === 0 ? "—" : `${Math.round((Number(fila.utiles) / total) * 100)} %`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function Dato({ titulo, valor, pie }: { titulo: string; valor: string; pie: string }) {
  return (
    <div className="rounded-xl border border-border-subtle bg-surface px-3 py-3">
      <p className="text-xs text-muted">{titulo}</p>
      <p className="mt-1 text-lg font-semibold tabular-nums">{valor}</p>
      <p className="mt-0.5 text-xs text-muted">{pie}</p>
    </div>
  );
}
