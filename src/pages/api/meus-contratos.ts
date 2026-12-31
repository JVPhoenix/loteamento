import { clientCpf, getUser } from "@/server/auth";
import { db } from "@/server/db";
import { RequestError } from "@/server/errors";
import { handler } from "@/server/handler";
import { digits } from "@/utils/login";

export default handler({
  GET: async (req) => {
    const user = await getUser(req);
    if (!user) throw new RequestError(401, "Entre novamente para continuar");
    if (user.mustChange) throw new RequestError(403, "Troque a senha provisória para continuar");
    if (!/^\d{11}$/.test(user.login)) return [];
    const contracts = await db.clients.findMany({ where: { cpf: clientCpf(user.login) } });
    // Dois clientes podem estar com o mesmo CPF por erro de digitação
    return user.birth ? contracts.filter(({ birth }) => digits(birth) === user.birth) : contracts;
  },
});
