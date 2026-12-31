import { UserRoles } from "@/types";
import { digits, normalizeLogin } from "@/utils/login";
import { maskCpf } from "@/utils/sale";
import type { Prisma, Users } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import type { NextApiRequest, NextApiResponse } from "next";
import { db } from "./db";
import { ConflictError, RequestError } from "./errors";
import { checkPassword, hashPassword } from "./password";

export const STAFF = [UserRoles.Admins, UserRoles.Employee, UserRoles.Sales];
export const MANAGERS = [UserRoles.Admins, UserRoles.Employee];

const SESSION_DAYS = 7;
const BLOCK_MINUTES = 15;
const MAX_BY_LOGIN = 5;
const MAX_BY_ADDRESS = 30;

// SESSÃO

export const COOKIE = "sessao";
const sessionId = (token: string) => createHash("sha256").update(token).digest("hex");

function setCookie(res: NextApiResponse, token: string, seconds: number) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader("Set-Cookie", `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${seconds}${secure}`);
}

async function startSession(res: NextApiResponse, login: string) {
  const token = randomBytes(32).toString("base64url");
  const seconds = SESSION_DAYS * 24 * 60 * 60;
  await db.sessions.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  await db.sessions.create({
    data: { id: sessionId(token), login, expiresAt: new Date(Date.now() + seconds * 1000) },
  });
  setCookie(res, token, seconds);
}

export async function endSession(req: NextApiRequest, res: NextApiResponse) {
  const token = req.cookies[COOKIE];
  if (token) await db.sessions.deleteMany({ where: { id: sessionId(token) } });
  setCookie(res, "", 0);
}

export async function getUser(req: NextApiRequest): Promise<Users | null> {
  const token = req.cookies[COOKIE];
  if (!token) return null;
  const session = await db.sessions.findUnique({ where: { id: sessionId(token) } });
  if (!session || session.expiresAt < new Date()) return null;
  return db.users.findUnique({ where: { login: session.login } });
}

// Exige alguém com um dos cargos. Quem ainda está com a senha provisória só pode trocá-la.
export async function requireRole(req: NextApiRequest, allowed: string[]) {
  const user = await getUser(req);
  if (!user) throw new RequestError(401, "Entre novamente para continuar");
  if (user.mustChange) throw new RequestError(403, "Troque a senha provisória para continuar");
  if (!allowed.includes(user.role)) throw new RequestError(403, "Você não tem permissão para fazer isso");
  return user;
}

export const firstName = (user: { name: string }) => user.name.split(" ")[0];

// DADOS DE QUEM É DA EQUIPE

export function readLogin(body: any) {
  const login = normalizeLogin(String(body?.login ?? ""));
  if (!/^(\d{11}|[a-z0-9._-]{3,30})$/.test(login)) {
    throw new RequestError(400, "O login é um CPF ou um nome de 3 a 30 letras e números, sem espaço nem acento");
  }
  return login;
}

export function readName(body: any) {
  const name = String(body?.name ?? "").trim().replace(/\s+/g, " ").slice(0, 100);
  if (!name) throw new RequestError(400, "Informe o nome");
  return name;
}

// Um login ou CPF não pode levar a duas contas, nem tirar o acesso de um cliente
export async function checkAvailable(tx: Prisma.TransactionClient, value: string, ownLogin?: string) {
  const taken = await tx.users.findFirst({
    where: { OR: [{ login: value }, { cpf: value }], NOT: { login: ownLogin ?? "" } },
  });
  const isCpf = /^\d{11}$/.test(value);
  if (taken && taken.role !== UserRoles.Users) {
    throw new ConflictError(`Já existe alguém na equipe com este ${isCpf ? "CPF" : "login"}`);
  }
  if (taken || (isCpf && (await tx.clients.findFirst({ where: { cpf: clientCpf(value) } })))) {
    throw new ConflictError("Este CPF tem contrato. Só um administrador pode ligá-lo a um acesso, em Equipe, no botão CPF.");
  }
}

// Quem é da equipe também pode ter contrato, pelo CPF cadastrado no acesso
export function contractsCpf(user: Users) {
  const cpf = STAFF.includes(user.role as UserRoles) && user.cpf ? user.cpf : user.login;
  return /^\d{11}$/.test(cpf) ? cpf : null;
}

// ENTRADA

// O cliente pode ter o CPF salvo com ou sem pontuação
export const clientCpf = (login: string) => ({ in: [login, maskCpf(login)] });

// Conta a tentativa antes de conferir a senha, para que várias ao mesmo tempo não passem do limite
async function countAttempt(id: string, max: number) {
  const now = new Date();
  const until = new Date(now.getTime() + BLOCK_MINUTES * 60 * 1000);
  await db.loginAttempts.deleteMany({ where: { until: { lt: now } } });
  const count = () =>
    db.loginAttempts.upsert({
      where: { id },
      create: { id, count: 1, until },
      update: { count: { increment: 1 } },
    });
  // Duas criações ao mesmo tempo: a segunda falha, e na repetição ela só soma
  const attempt = await count().catch(count);
  if (attempt.count > max) {
    throw new RequestError(429, `Muitas tentativas. Espere ${BLOCK_MINUTES} minutos e tente de novo.`);
  }
}

// Sem usuário criado, o cliente entra com o CPF e a data de nascimento, e depois escolhe a própria senha.
// Por isso, cadastrar a venda já cria o acesso.
async function firstAccess(login: string, password: string) {
  if (!/^\d{11}$/.test(login) || digits(password).length !== 8) return null;
  const clients = await db.clients.findMany({ where: { cpf: clientCpf(login) } });
  const client = clients.find(({ birth }) => digits(birth) === digits(password));
  if (!client) return null;
  return db.users.create({
    data: {
      login,
      name: client.name,
      role: UserRoles.Users,
      birth: digits(password),
      password: await hashPassword(digits(password)),
    },
  });
}

// Usada quando o login não existe, para a resposta demorar o mesmo tempo
const unknownPassword = hashPassword(randomBytes(32).toString("hex"));

export async function signIn(req: NextApiRequest, res: NextApiResponse, typedLogin: string, password: string) {
  const login = normalizeLogin(typedLogin);
  const address = req.headers["x-nf-client-connection-ip"] ?? req.socket.remoteAddress;
  await countAttempt(`endereco:${address}`, MAX_BY_ADDRESS);

  const saved =
    (await db.users.findUnique({ where: { login } })) ??
    (/^\d{11}$/.test(login) ? await db.users.findFirst({ where: { cpf: login, role: { in: STAFF } } }) : null);
  // Pelo usuário ou pelo CPF, as tentativas são da mesma conta
  const account = `login:${saved?.login ?? login}`;
  await countAttempt(account, MAX_BY_LOGIN);

  const correct = await checkPassword(password, saved?.password ?? (await unknownPassword));
  const user = saved ? (correct ? saved : null) : await firstAccess(login, password);
  if (!user) throw new RequestError(401, "Login ou senha incorretos");

  await db.loginAttempts.deleteMany({ where: { id: account } });
  await startSession(res, user.login);
  return user;
}

// Com limite, para que uma sessão esquecida aberta não sirva para descobrir a senha
export async function confirmPassword(user: Users, password: unknown) {
  if (typeof password !== "string" || password.length > 200) return false;
  await countAttempt(`senha:${user.login}`, MAX_BY_LOGIN);
  if (!(await checkPassword(password, user.password))) return false;
  await db.loginAttempts.deleteMany({ where: { id: `senha:${user.login}` } });
  return true;
}

// Encerra as sessões abertas em outros aparelhos
export async function changePassword(res: NextApiResponse, login: string, password: string) {
  await db.users.update({ where: { login }, data: { password: await hashPassword(password), mustChange: false } });
  await db.sessions.deleteMany({ where: { login } });
  await startSession(res, login);
}
