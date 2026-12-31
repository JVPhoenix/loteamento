import { checkAvailable, readLogin, readName, requireRole, STAFF } from "@/server/auth";
import { db } from "@/server/db";
import { ConflictError, RequestError } from "@/server/errors";
import { handler } from "@/server/handler";
import { hashPassword } from "@/server/password";
import { UserRoles } from "@/types";
import { digits, passwordError } from "@/utils/login";
import type { NextApiRequest } from "next";

const admin = (req: NextApiRequest) => requireRole(req, [UserRoles.Admins]);

function readPassword(password: unknown, login: string) {
  const error = passwordError(password, login);
  if (error) throw new RequestError(400, error);
  return hashPassword(password as string);
}

// Com contrato neste CPF, a pessoa passa a ver os contratos pelo acesso da equipe, e o de cliente deixa de existir
async function linkCpf(login: string, cpf: string) {
  if (cpf && cpf.length !== 11) throw new RequestError(400, "O CPF precisa ter 11 números");
  await db.$transaction(async (tx) => {
    if (cpf) {
      const taken = await tx.users.findFirst({
        where: { OR: [{ login: cpf }, { cpf }], role: { in: STAFF }, login: { not: login } },
      });
      if (taken) throw new ConflictError("Já existe alguém na equipe com este CPF");
    }
    const { count } = await tx.users.updateMany({ where: { login, role: { in: STAFF } }, data: { cpf: cpf || null } });
    if (!count) throw new RequestError(404, "Pessoa não encontrada");
    if (!cpf) return;
    const { count: removed } = await tx.users.deleteMany({ where: { login: cpf, role: UserRoles.Users } });
    if (removed) await tx.sessions.deleteMany({ where: { login: cpf } });
  });
}

export default handler({
  GET: async (req) => {
    const user = await admin(req);
    const team = await db.users.findMany({
      where: { role: { in: STAFF } },
      select: { login: true, name: true, role: true, cpf: true, mustChange: true },
      orderBy: { name: "asc" },
    });
    return team.map((member) => ({ ...member, self: member.login === user.login }));
  },

  POST: async (req) => {
    await admin(req);
    const login = readLogin(req.body);
    const name = readName(req.body);
    const { role } = req.body;
    if (!STAFF.includes(role)) throw new RequestError(400, "Escolha o cargo");
    await checkAvailable(db, login);
    await db.users.create({ data: { login, name, role, password: await readPassword(req.body.password, login) } });
  },

  // Novo cargo, CPF ou nova senha provisória
  PUT: async (req) => {
    const user = await admin(req);
    const login = readLogin(req.body);
    const { role } = req.body;
    if (role !== undefined) {
      if (!STAFF.includes(role)) throw new RequestError(400, "Escolha o cargo");
      // Assim sempre sobra um administrador
      if (login === user.login) throw new ConflictError("Você não pode mudar o próprio cargo");
      const { count } = await db.users.updateMany({ where: { login, role: { in: STAFF } }, data: { role } });
      if (!count) throw new RequestError(404, "Pessoa não encontrada");
      return;
    }
    if (req.body.cpf !== undefined) return linkCpf(login, digits(req.body.cpf));
    const password = await readPassword(req.body.password, login);
    const { count } = await db.users.updateMany({
      where: { login, role: { in: STAFF } },
      data: { password, mustChange: true },
    });
    if (!count) throw new RequestError(404, "Pessoa não encontrada");
    await db.$transaction([
      db.sessions.deleteMany({ where: { login } }),
      db.loginAttempts.deleteMany({ where: { id: `login:${login}` } }),
    ]);
  },

  DELETE: async (req) => {
    const user = await admin(req);
    const login = readLogin(req.body);
    if (login === user.login) throw new ConflictError("Você não pode remover o próprio acesso");
    await db.$transaction([
      db.sessions.deleteMany({ where: { login } }),
      db.users.deleteMany({ where: { login, role: { in: STAFF } } }),
    ]);
  },
});
