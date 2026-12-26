import { Chat } from "@/components/Chat";
import { restantesDelVisitante } from "@/lib/cuota";

export default async function NewConversationPage() {
  const conversationId = crypto.randomUUID();
  const restantes = await restantesDelVisitante();

  return <Chat conversationId={conversationId} initialMessages={[]} isNew restantes={restantes} />;
}
