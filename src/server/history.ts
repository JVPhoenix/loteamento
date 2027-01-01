import { describeChange } from "@/utils/history";
import type { Clients, Prisma, Users } from "@prisma/client";

export const recordAction = (tx: Prisma.TransactionClient, user: Users, clientIds: string[], action: string) =>
  tx.history.createMany({
    data: clientIds.map((clientId) => ({ clientId, action, by: user.name, at: new Date(), changes: [] })),
  });

// Na mesma transação da alteração: ou as duas são salvas, ou nenhuma é
export async function recordChange(tx: Prisma.TransactionClient, user: Users, before: Clients, after: Clients) {
  const change = describeChange(before, after);
  if (change) await tx.history.create({ data: { ...change, clientId: after.id, by: user.name, at: new Date() } });
}
