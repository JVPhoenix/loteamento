import type { Payment } from "@/utils/payment";
import { addReceipt, changeReceipt, type PaidContract } from "@/utils/receipts";
import type { Clients, Prisma, Users } from "@prisma/client";
import { firstName } from "./auth";
import { db } from "./db";
import { ConflictError, RequestError } from "./errors";
import { recordChange } from "./history";

async function findContract(tx: Prisma.TransactionClient, id: string, receipts: number) {
  const client = await tx.clients.findUnique({ where: { id } });
  if (!client) throw new RequestError(404, "Contrato não encontrado");
  if (client.status === false) throw new ConflictError("Este contrato está encerrado");
  // A tela informa quantos recebimentos ela via. Se mudou, alguém registrou outro (ou houve clique duplo).
  if (client.receipts.length !== receipts) {
    throw new ConflictError("Este contrato recebeu outro pagamento. Atualize a página e confira.");
  }
  return client;
}

async function save(tx: Prisma.TransactionClient, user: Users, before: Clients, contract: PaidContract) {
  const { paymentList, rules, receipts } = contract;
  const after = await tx.clients.update({
    where: { id: before.id },
    data: { paymentList, rules: rules ?? null, receipts: { set: receipts } },
  });
  await recordChange(tx, user, before, after);
  return after;
}

export function registerPayment(user: Users, id: string, receipts: number, payment: Payment) {
  return db.$transaction(async (tx) => {
    const client = await findContract(tx, id, receipts);
    return save(tx, user, client, addReceipt(client, payment, firstName(user)));
  });
}

// Corrige um recebimento, ou apaga quando não há "payment"
export function changePayment(user: Users, id: string, receipts: number, index: number, payment?: Payment) {
  return db.$transaction(async (tx) => {
    const client = await findContract(tx, id, receipts);
    if (!client.receipts[index]) throw new RequestError(404, "Recebimento não encontrado");
    const changed = changeReceipt(client, index, payment);
    if (!changed) throw new ConflictError("As parcelas deste recebimento foram alteradas. Corrija a lista à mão.");
    return save(tx, user, client, changed);
  });
}
