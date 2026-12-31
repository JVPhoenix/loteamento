// Cria um administrador do site, ou troca a senha dele. Uso: npm run criar-administrador
// O endereço do banco e a senha são digitados aqui e não aparecem na tela.
import { PrismaClient } from "@prisma/client";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { hashPassword } from "../src/server/password.ts";
import { normalizeLogin, passwordError } from "../src/utils/login.ts";

let hidden = false;
const output = new Writable({
  write(chunk, encoding, done) {
    if (!hidden) process.stdout.write(chunk, encoding);
    done();
  },
});
const terminal = createInterface({ input: process.stdin, output, terminal: true });
const ask = (question) => terminal.question(question);
async function askHidden(question) {
  process.stdout.write(question);
  hidden = true;
  const answer = await terminal.question("");
  hidden = false;
  process.stdout.write("\n");
  return answer;
}

const url = process.env.DATABASE_URL || (await askHidden("Endereço do banco (DATABASE_URL): ")).trim();
const { host, pathname } = new URL(url);
console.log(`Banco: ${pathname.slice(1)} em ${host}`);

const name = (await ask("Nome: ")).trim();
const login = normalizeLogin(await ask("Login (CPF ou um nome sem espaço): "));
const password = await askHidden("Senha: ");
const repeated = await askHidden("Repita a senha: ");
terminal.close();

const error =
  (!name && "Informe o nome") ||
  (!/^(\d{11}|[a-z0-9._-]{3,30})$/.test(login) && "Login inválido") ||
  passwordError(password, login) ||
  (password !== repeated && "As duas senhas estão diferentes");

if (error) {
  console.error(error);
  process.exitCode = 1;
} else {
  const db = new PrismaClient({ datasourceUrl: url });
  const data = { name, role: "Administrador", password: await hashPassword(password), mustChange: false };
  await db.users.upsert({ where: { login }, create: { login, ...data }, update: data });
  await db.sessions.deleteMany({ where: { login } });
  await db.$disconnect();
  console.log("Pronto. Já pode entrar no painel com este login.");
}
