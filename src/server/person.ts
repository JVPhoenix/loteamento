import { UserRoles } from "@/types";
import { digits } from "@/utils/login";
import { contractOnlyFields, personDetails, type PersonChange } from "@/utils/person";
import type { Clients, Prisma, Users } from "@prisma/client";
import { clientCpf } from "./auth";
import { db } from "./db";
import { ConflictError, RequestError } from "./errors";
import { recordChange } from "./history";
import { LoteStatus, parseLoteLabels } from "./lotes";

interface Identity {
  cpf: string;
  birth: string;
}
const identity = ({ cpf, birth }: Identity): Identity => ({ cpf: digits(cpf), birth: digits(birth) });

async function updateContract(tx: Prisma.TransactionClient, user: Users, before: Clients, change: PersonChange) {
  const { nationality, job, document, secondName, secondDetails, ...fields } = change;
  const details = Object.fromEntries(
    personDetails.filter((key) => key in change).map((key) => [key, change[key]?.trim() || null]),
  );
  const after = await tx.clients.update({
    where: { id: before.id },
    data: { ...fields, ...(Object.keys(details).length && { details: { ...before.details, ...details } }) },
  });
  // O mapa mostra o comprador do lote. Lote dividido pode estar no nome do outro comprador.
  if (before.status !== false && (after.name !== before.name || after.phone !== before.phone)) {
    await tx.lotes.updateMany({
      where: {
        phase: after.phase,
        label: { in: parseLoteLabels(after.lote) },
        situation: LoteStatus.Sold,
        reservedFor: before.name,
      },
      data: { reservedFor: after.name, reservedForContact: after.phone },
    });
  }
  await recordChange(tx, user, before, after);
}

const removeAccess = async (tx: Prisma.TransactionClient, login: string) => {
  await tx.sessions.deleteMany({ where: { login } });
  await tx.users.deleteMany({ where: { login, role: UserRoles.Users } });
};

// O login do cliente é o CPF, e o nascimento diz quais contratos são dele: os dois acompanham a correção
async function moveAccess(tx: Prisma.TransactionClient, old: Identity, now: Identity) {
  const account = await tx.users.findUnique({ where: { login: old.cpf } });
  const moving = account?.role === UserRoles.Users && account.birth === old.birth ? account : null;
  if (moving) await removeAccess(tx, old.cpf);

  let current = await tx.users.findFirst({ where: { OR: [{ login: now.cpf }, { cpf: now.cpf }] } });
  // Sobra de um cadastro antigo: nenhum contrato tem este CPF com aquele nascimento
  if (current?.role === UserRoles.Users && current.birth !== now.birth) {
    await removeAccess(tx, current.login);
    current = null;
  }
  // Quem ainda não escolheu uma senha entra de novo com o nascimento, já corrigido
  if (moving && !current && !moving.mustChange) {
    await tx.users.create({ data: { ...moving, login: now.cpf, birth: now.birth } });
  }
}

// Com "everyContract", o que é da pessoa muda em todos os contratos dela
export function savePerson(user: Users, id: string, change: PersonChange, everyContract: boolean) {
  return db.$transaction(
    async (tx) => {
      const before = await tx.clients.findUnique({ where: { id } });
      if (!before) throw new RequestError(404, "Contrato não encontrado");
      const old = identity(before);
      const now = identity({ ...before, ...change });
      const identityChanged = old.cpf !== now.cpf || old.birth !== now.birth;

      if (old.cpf !== now.cpf) {
        const owners = await tx.clients.findMany({ where: { cpf: clientCpf(now.cpf) }, select: { birth: true } });
        if (owners.some(({ birth }) => digits(birth) !== now.birth)) {
          throw new ConflictError("Já existe um contrato com este CPF e outra data de nascimento. Confira os dois.");
        }
      }

      const sameCpf = await tx.clients.findMany({ where: { cpf: clientCpf(old.cpf), id: { not: id } } });
      const others = sameCpf.filter(({ birth }) => digits(birth) === old.birth);
      await updateContract(tx, user, before, change);
      if (everyContract) {
        const shared = Object.fromEntries(
          Object.entries(change).filter(([key]) => !(contractOnlyFields as string[]).includes(key)),
        );
        if (Object.keys(shared).length) for (const other of others) await updateContract(tx, user, other, shared);
      }

      // Se outro contrato ficou com os dados antigos, o acesso antigo continua sendo dele
      if (identityChanged && (everyContract || !others.length)) await moveAccess(tx, old, now);
      if (change.name) {
        await tx.users.updateMany({
          where: { login: now.cpf, role: UserRoles.Users, birth: now.birth },
          data: { name: change.name },
        });
      }
    },
    { timeout: 9000 },
  );
}
