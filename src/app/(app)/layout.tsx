import { createClient } from "@/lib/supabase/server";
import { listConversations } from "@/lib/conversations";
import { Sidebar } from "@/components/Sidebar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Ya no se redirige a /login: la demo es abierta y quien llega por primera vez
  // no tiene sesión hasta que envía su primer mensaje. La sesión anónima la crea
  // la ruta de chat.
  const esVisitante = !user || user.is_anonymous === true;
  const conversations = user ? await listConversations() : [];

  // El RLS de team_members solo deja ver la fila propia, así que esto responde
  // por quien pregunta y por nadie más.
  const { data: fichaDeEquipo } = esVisitante
    ? { data: null }
    : await supabase.from("team_members").select("user_id").maybeSingle();

  return (
    <div className="flex h-dvh">
      <Sidebar
        conversations={conversations}
        userEmail={esVisitante ? null : (user?.email ?? null)}
        esDelEquipo={Boolean(fichaDeEquipo)}
      />
      <div className="min-w-0 flex-1 overflow-hidden">{children}</div>
    </div>
  );
}
