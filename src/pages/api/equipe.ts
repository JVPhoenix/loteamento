import { requireRole, STAFF } from "@/server/auth";
import { db } from "@/server/db";
import { ConflictError, RequestError } from "@/server/errors";
import { handler } from "@/server/handler";
import { hashPassword } from "@/server/password";
import { UserRoles } from "@/types";
import { normalizeLogin, passwordError } from "@/utils/login";
import type { NextApiRequest } from "next";

const admin = (req: NextApiRequest) => requireRole(req, [UserRoles.Admins]);

function readLogin(body: any) {
  const login = normalizeLogin(String(body?.login ?? ""));
  if (!/^(\d{11}|[a-z0-9._-]{3,30})$/.test(login)) {
    throw new RequestError(400, "O login é um CPF ou um nome de 3 a 30 letras e números, sem espaço nem acento");
  }
  return login;
}

function readPassword(password: unknown, login: string) {
  const error = passwordError(password, login);
  if (error) throw new RequestError(400, error);
  return hashPassword(password as string);
}

export default handler({
  GET: async (req) => {
    await admin(req);
    return db.users.findMany({
      where: { role: { in: STAFF } },
      select: { login: true, name: true, role: true, mustChange: true },
      orderBy: { name: "asc" },
    });
  },

  POST: async (req) => {
    await admin(req);
    const login = readLogin(req.body);
    const name = String(req.body.name ?? "").trim().slice(0, 100);
    const { role } = req.body;
    if (!name) throw new RequestError(400, "Informe o nome");
    if (!STAFF.includes(role)) throw new RequestError(400, "Escolha o cargo");
    if (await db.users.findUnique({ where: { login } })) throw new ConflictError("Já existe alguém com este login");
    await db.users.create({ data: { login, name, role, password: await readPassword(req.body.password, login) } });
  },

  // Nova senha provisória
  PUT: async (req) => {
    await admin(req);
    const login = readLogin(req.body);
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
