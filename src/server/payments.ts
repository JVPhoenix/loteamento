import { applyPayment, cleanRules } from "@/utils/contract";
import { paymentListToSave } from "@/utils/client";
import { parseDate, type Payment } from "@/utils/payment";
import type { Clients, Prisma } from "@prisma/client";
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

const withBalance = (rules: Clients["rules"], balance: number) =>
  cleanRules({ ...rules, balance: Math.round(balance * 100) / 100 || null });

export function registerPayment(id: string, receipts: number, payment: Payment, registeredBy: string) {
  const { date, amount, fee } = payment;
  return db.$transaction(async (tx) => {
    const client = await findContract(tx, id, receipts);
    const before = client.rules?.balance ?? 0;
    const { installments, balance } = applyPayment(client, amount, parseDate(date));

    return tx.clients.update({
      where: { id },
      data: {
        paymentList: paymentListToSave([...client.paymentList, ...Array<string>(installments).fill(date)]),
        rules: withBalance(client.rules, balance),
        receipts: {
          push: { date, amount, fee, installments, balanceChange: balance - before, registeredBy },
        },
      },
    });
  });
}

// Desfaz só o último recebimento, porque os seguintes foram calculados a partir dele
export function undoPayment(id: string, receipts: number) {
  return db.$transaction(async (tx) => {
    const client = await findContract(tx, id, receipts);
    const last = client.receipts.at(-1);
    if (!last) throw new ConflictError("Este contrato não tem recebimento para desfazer");

    const paymentList = [...client.paymentList];
    for (let i = 0; i < last.installments; i++) {
      const index = paymentList.lastIndexOf(last.date);
      if (index < 0) throw new ConflictError("As parcelas deste recebimento foram alteradas. Corrija a lista à mão.");
      paymentList.splice(index, 1);
    }

    return tx.clients.update({
      where: { id },
      data: {
        paymentList: paymentListToSave(paymentList),
        rules: withBalance(client.rules, (client.rules?.balance ?? 0) - last.balanceChange),
        receipts: { set: client.receipts.slice(0, -1) },
      },
    });
  });
}
