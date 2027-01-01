import { clientCpf, contractsCpf, getUser } from "@/server/auth";
import { db } from "@/server/db";
import { RequestError } from "@/server/errors";
import { handler } from "@/server/handler";
import { digits } from "@/utils/login";
import type { Clients } from "@prisma/client";

// A observação, os dados do contrato em PDF, o recibo de quitação e quem registrou cada pagamento são só para a equipe
const forClient = ({ obs, details, digitalSettlement, receipts, ...contract }: Clients) => ({
  ...contract,
  receipts: receipts.map(({ registeredBy, ...receipt }) => receipt),
});

export default handler({
  GET: async (req) => {
    const user = await getUser(req);
    if (!user) throw new RequestError(401, "Entre novamente para continuar");
    if (user.mustChange) throw new RequestError(403, "Troque a senha provisória para continuar");
    const cpf = contractsCpf(user);
    if (!cpf) return [];
    const contracts = await db.clients.findMany({ where: { cpf: clientCpf(cpf) } });
    // Dois clientes podem estar com o mesmo CPF por erro de digitação
    const own = user.birth ? contracts.filter(({ birth }) => digits(birth) === user.birth) : contracts;
    return own.map(forClient);
  },
});
