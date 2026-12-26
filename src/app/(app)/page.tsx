import { after } from "next/server";
import { Chat } from "@/components/Chat";
import { restantesDelVisitante } from "@/lib/cuota";
import { huellaDeLaVisita, registrarVisita } from "@/lib/visitas";

export default async function NewConversationPage() {
  const conversationId = crypto.randomUUID();
  const restantes = await restantesDelVisitante();

  /* Solo se cuenta aquí, en la portada: /c/[id] es alguien que ya ha escrito y
     se contaría dos veces. La huella se lee ahora, porque Next no deja usar
     headers() dentro de after(), y la escritura va después de la respuesta
     para que medir no le cueste ni un milisegundo a quien entra. */
  const huella = await huellaDeLaVisita();
  if (huella) after(() => registrarVisita(huella));

  return <Chat conversationId={conversationId} initialMessages={[]} isNew restantes={restantes} />;
}
