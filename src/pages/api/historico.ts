import { MANAGERS, requireRole } from "@/server/auth";
import { db } from "@/server/db";
import { RequestError } from "@/server/errors";
import { handler } from "@/server/handler";

// Quem mudou o quê em um contrato, do mais novo para o mais antigo
export default handler({
  GET: async (req) => {
    await requireRole(req, MANAGERS);
    const clientId = req.query.contrato;
    if (typeof clientId !== "string" || !/^[0-9a-f]{24}$/.test(clientId)) throw new RequestError(400, "Dados inválidos");
    return db.history.findMany({ where: { clientId }, orderBy: { at: "desc" }, take: 200 });
  },
});
