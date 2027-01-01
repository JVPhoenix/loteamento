import { LotesStatus } from "@/types";
import type { Sale } from "@/utils/sale";
import type { Users } from "@prisma/client";
import { firstName } from "./auth";
import { db } from "./db";
import { ConflictError, RequestError } from "./errors";
import { recordAction } from "./history";
import { joinStreets } from "./lotes";

// Cadastra o cliente e marca os lotes como vendidos juntos: ou tudo é salvo, ou nada é.
export function createSale({ loteIds, client }: Sale, user: Users) {
  return db.$transaction(async (tx) => {
    const lotes = await tx.lotes.findMany({ where: { id: { in: loteIds } } });
    if (lotes.length !== loteIds.length || lotes.some((lote) => lote.situation === LotesStatus.Sold)) {
      throw new ConflictError("Lote já vendido ou inexistente");
    }
    if (new Set(lotes.map((lote) => lote.phase)).size > 1) {
      throw new RequestError(400, "Lotes de etapas diferentes precisam de contratos separados");
    }
    if (await tx.clients.findFirst({ where: { contractNumber: client.contractNumber } })) {
      throw new ConflictError("Já existe um contrato com este número");
    }

    const { count } = await tx.lotes.updateMany({
      where: { id: { in: loteIds }, situation: { not: LotesStatus.Sold } },
      data: {
        situation: LotesStatus.Sold,
        reservedBy: firstName(user),
        reservedFor: client.name,
        reservedForContact: client.phone,
        reservedDate: new Date().toISOString(),
      },
    });
    if (count !== loteIds.length) throw new ConflictError("Lote já vendido ou inexistente");

    // Lote, dimensão e etapa vêm do banco, na ordem em que foram escolhidos
    const chosen = loteIds.map((id) => lotes.find((lote) => lote.id === id)!);
    const street = joinStreets(chosen.map((lote) => lote.street));
    const created = await tx.clients.create({
      data: {
        ...client,
        details: street ? { street } : undefined,
        phase: chosen[0].phase,
        lote: chosen.map((lote) => lote.label).join(", "),
        dimension: chosen.map((lote) => lote.size).join(", "),
        price: client.price ?? chosen.reduce((total, lote) => total + lote.price, 0),
      },
    });
    await recordAction(tx, user, [created.id], "Cadastrou a venda");
    return created;
  });
}
