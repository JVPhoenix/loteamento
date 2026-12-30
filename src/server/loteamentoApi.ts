import { UserRoles } from "@/types";
import { getSession } from "@auth0/nextjs-auth0";
import type { NextApiRequest, NextApiResponse } from "next";

// Código exclusivo do servidor: a API_KEY não pode ser importada por componentes.

export const STAFF = [UserRoles.Admins, UserRoles.Employee, UserRoles.Sales];
export const MANAGERS = [UserRoles.Admins, UserRoles.Employee];

export async function getRoles(req: NextApiRequest, res: NextApiResponse): Promise<string[]> {
  const session = await getSession(req, res);
  const roles = session?.user.userRoles;
  return Array.isArray(roles) ? roles : [];
}

export const hasRole = (roles: string[], allowed: string[]) => roles.some((role) => allowed.includes(role));

export async function callApi(url: string | undefined, method = "GET", body?: unknown) {
  if (!url || !process.env.API_KEY) throw new Error("API do loteamento não configurada");

  const response = await fetch(url, {
    method,
    headers: {
      "x-api-key": process.env.API_KEY,
      ...(body !== undefined && { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  return { ok: response.ok, status: response.status, data: await response.json() };
}

// Dados pessoais não ficam em cache, e falhas não expõem detalhes internos.
export const withErrors =
  (handler: (req: NextApiRequest, res: NextApiResponse) => Promise<unknown>) =>
  async (req: NextApiRequest, res: NextApiResponse) => {
    res.setHeader("Cache-Control", "private, no-store");
    try {
      await handler(req, res);
    } catch (error) {
      console.error(error);
      res.status(502).json({ message: "Não foi possível acessar os dados" });
    }
  };
