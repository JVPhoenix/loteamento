import { Prisma } from "@prisma/client";
import type { NextApiHandler, NextApiRequest, NextApiResponse } from "next";
import { RequestError } from "./errors";

// Duas alterações do mesmo dado ao mesmo tempo: o banco cancela uma delas com este código
const WRITE_CONFLICT = "P2034";

type Method = "GET" | "POST" | "PUT" | "DELETE";

// Dados pessoais não ficam em cache, e falhas não expõem detalhes internos.
export const handler =
  (methods: Partial<Record<Method, (req: NextApiRequest, res: NextApiResponse) => Promise<unknown>>>): NextApiHandler =>
  async (req, res) => {
    res.setHeader("Cache-Control", "private, no-store");
    const run = methods[req.method as Method];
    if (!run) return res.status(405).end();
    // Formulários de outros sites não conseguem enviar JSON
    if (req.method !== "GET" && !req.headers["content-type"]?.startsWith("application/json")) {
      return res.status(415).end();
    }

    try {
      res.json((await run(req, res)) ?? { ok: true });
    } catch (error) {
      if (error instanceof RequestError) return res.status(error.status).json({ message: error.message });
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === WRITE_CONFLICT) {
        return res.status(409).json({ message: "Outra pessoa alterou este dado agora mesmo. Confira e tente de novo." });
      }
      console.error(error);
      return res.status(500).json({ message: "Não foi possível acessar os dados" });
    }
  };
