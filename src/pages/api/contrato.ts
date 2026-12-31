import { MANAGERS, requireRole } from "@/server/auth";
import { db } from "@/server/db";
import { RequestError } from "@/server/errors";
import { handler } from "@/server/handler";

// Texto do contrato de uma etapa. Tem dados do vendedor e das testemunhas.
export default handler({
  GET: async (req) => {
    await requireRole(req, MANAGERS);
    const template = await db.contractTemplates.findUnique({ where: { phase: Number(req.query.etapa) || 0 } });
    if (!template) throw new RequestError(404, "O modelo de contrato desta etapa ainda não foi cadastrado");
    return template.content;
  },
});
