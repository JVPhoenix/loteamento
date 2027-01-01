import type { ClientsDataInterface } from "@/types";
import { clientStatus } from "./client.ts";
import { installmentDueDate, overdueAmount, overdueInstallments, paidInstallments } from "./contract.ts";
import { plainMoney, whatsappLink, whatsappNumber } from "./whatsapp.ts";

const capitalize = (word: string) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();

// Cobrança sem multa nem juros, com os mesmos valores da tela do contrato. *Negrito* é do WhatsApp.
export function chargeMessage(client: ClientsDataInterface, today = new Date()) {
  const overdue = overdueInstallments(client, today);
  const oldest = installmentDueDate(client, paidInstallments(client.paymentList) + 1).toLocaleDateString("pt-BR");
  return [
    `Olá, ${capitalize(client.name.trim().split(/\s+/)[0])}! Aqui é do Loteamento R. Martins.`,
    "",
    `Consta em aberto no seu contrato ${client.contractNumber} (${client.lote}, ${client.phase}ª etapa):`,
    "",
    overdue === 1
      ? `*1 parcela em atraso*, vencida em ${oldest}`
      : `*${overdue} parcelas em atraso*, a mais antiga vencida em ${oldest}`,
    `*Total:* ${plainMoney(overdueAmount(client, today))}`,
    "",
    "Se você já pagou, por favor envie o comprovante por aqui. Se precisar, fale com a gente para combinar o pagamento.",
  ].join("\n");
}

// "" quando não há o que cobrar ou não há um telefone completo
export function chargeLink(client: ClientsDataInterface, today = new Date()) {
  if (clientStatus(client, today) !== "atrasado" || !overdueAmount(client, today)) return "";
  const number = whatsappNumber(client.phone);
  return number && whatsappLink(number, chargeMessage(client, today));
}
