import type { Prisma } from "@prisma/client";
import { ConflictError } from "./errors.ts";

export const LoteStatus = { Free: "livre", Sold: "vendido" } as const;

// Lê os lotes escritos no contrato, em todos os formatos já usados:
// "Quadra 2 - Lotes 1 ao 9", "Quadra 6 - Metade do Lote 13 e o Lote 12", "Quadra 5 - Lote 7, Quadra 5 - Lote 8"
export function parseLoteLabels(text: string): string[] {
  const labels = new Set<string>();
  for (const [, block, rest] of text.matchAll(/quadra\s*(\d+)((?:(?!quadra).)*)/gi)) {
    for (const [, first, last] of rest.matchAll(/(\d+)(?:\s*(?:ao|até)\s*(\d+))?/gi)) {
      for (let lote = Number(first); lote <= Number(last ?? first); lote++) {
        labels.add(`Quadra ${Number(block)} - Lote ${lote}`);
      }
    }
  }
  return [...labels];
}

// "Rua 1, Rua 2 e Avenida 1", sem repetir. Lote sem rua fica para preencher ao gerar o contrato.
export function joinStreets(streets: (string | null | undefined)[]): string | null {
  if (!streets.length || !streets.every(Boolean)) return null;
  const names = [...new Set(streets)];
  const last = names.pop()!;
  return names.length ? `${names.join(", ")} e ${last}` : last;
}

type Contract = { id: string; phase: number; lote: string; name: string; phone: string };

const isHalf = (contract: { lote: string }) => /metade/i.test(contract.lote);

async function findOwners(tx: Prisma.TransactionClient, contract: Contract) {
  const labels = parseLoteLabels(contract.lote);
  const active = await tx.clients.findMany({
    where: { phase: contract.phase, status: true, id: { not: contract.id } },
    select: { lote: true },
  });
  const owners = (label: string) => active.filter(({ lote }) => parseLoteLabels(lote).includes(label));
  return { labels, owners };
}

// Contrato encerrado: o lote volta a ficar livre, a não ser que outro contrato ativo também seja dele
export async function releaseLotes(tx: Prisma.TransactionClient, contract: Contract) {
  const { labels, owners } = await findOwners(tx, contract);
  await tx.lotes.updateMany({
    where: {
      phase: contract.phase,
      label: { in: labels.filter((label) => !owners(label).length) },
      situation: LoteStatus.Sold,
    },
    data: { situation: LoteStatus.Free, reservedBy: null, reservedFor: "", reservedForContact: "", reservedDate: null },
  });
}

// Contrato reativado: o lote volta a ficar vendido, se ninguém mais ficou com ele
export async function retakeLotes(tx: Prisma.TransactionClient, contract: Contract) {
  const { labels, owners } = await findOwners(tx, contract);
  if (labels.some((label) => owners(label).some((owner) => !isHalf(owner) && !isHalf(contract)))) {
    throw new ConflictError("O lote já está em outro contrato ativo");
  }

  const where = { phase: contract.phase, label: { in: labels } };
  if (await tx.lotes.findFirst({ where: { ...where, situation: { notIn: [LoteStatus.Free, LoteStatus.Sold] } } })) {
    throw new ConflictError("O lote está reservado para outra pessoa");
  }
  await tx.lotes.updateMany({
    where: { ...where, situation: LoteStatus.Free },
    data: {
      situation: LoteStatus.Sold,
      reservedFor: contract.name,
      reservedForContact: contract.phone,
      reservedDate: new Date().toISOString(),
    },
  });
}
