import type { Payment } from "@/utils/payment";
import { addReceipt, changeReceipt, type PaidContract } from "@/utils/receipts";
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { ConflictError, RequestError } from "./errors";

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

const save = (tx: Prisma.TransactionClient, id: string, { paymentList, rules, receipts }: PaidContract) =>
  tx.clients.update({ where: { id }, data: { paymentList, rules: rules ?? null, receipts: { set: receipts } } });

export function registerPayment(id: string, receipts: number, payment: Payment, registeredBy: string) {
  return db.$transaction(async (tx) =>
    save(tx, id, addReceipt(await findContract(tx, id, receipts), payment, registeredBy)),
  );
}

// Corrige um recebimento, ou apaga quando não há "payment"
export function changePayment(id: string, receipts: number, index: number, payment?: Payment) {
  return db.$transaction(async (tx) => {
    const client = await findContract(tx, id, receipts);
    if (!client.receipts[index]) throw new RequestError(404, "Recebimento não encontrado");
    const changed = changeReceipt(client, index, payment);
    if (!changed) throw new ConflictError("As parcelas deste recebimento foram alteradas. Corrija a lista à mão.");
    return save(tx, id, changed);
  });
}
