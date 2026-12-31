import { readLogin, readName, requireRole, STAFF } from "@/server/auth";
import { db } from "@/server/db";
import { ConflictError, RequestError } from "@/server/errors";
import { handler } from "@/server/handler";
import { hashPassword } from "@/server/password";
import { UserRoles } from "@/types";
import { passwordError } from "@/utils/login";
import type { NextApiRequest } from "next";

const admin = (req: NextApiRequest) => requireRole(req, [UserRoles.Admins]);

function readPassword(password: unknown, login: string) {
  const error = passwordError(password, login);
  if (error) throw new RequestError(400, error);
  return hashPassword(password as string);
}

export default handler({
  GET: async (req) => {
    const user = await admin(req);
    const team = await db.users.findMany({
      where: { role: { in: STAFF } },
      select: { login: true, name: true, role: true, mustChange: true },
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
    if (await db.users.findUnique({ where: { login } })) throw new ConflictError("Já existe alguém com este login");
    await db.users.create({ data: { login, name, role, password: await readPassword(req.body.password, login) } });
  },

  // Novo cargo ou nova senha provisória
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
