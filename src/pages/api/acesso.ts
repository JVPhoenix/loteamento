import { clientCpf, MANAGERS, requireRole } from "@/server/auth";
import { db } from "@/server/db";
import { RequestError } from "@/server/errors";
import { handler } from "@/server/handler";
import { recordAction } from "@/server/history";
import { UserRoles } from "@/types";
import { digits } from "@/utils/login";

// O cliente esqueceu a senha: o acesso volta a ser CPF e data de nascimento
export default handler({
  DELETE: async (req) => {
    const user = await requireRole(req, MANAGERS);
    const login = digits(req.body?.cpf);
    if (login.length !== 11) throw new RequestError(400, "CPF inválido");
    if (await db.users.findFirst({ where: { OR: [{ login }, { cpf: login }], role: { not: UserRoles.Users } } })) {
      throw new RequestError(409, "Este CPF é de alguém da equipe. A senha é trocada na tela Equipe.");
    }
    await db.$transaction(async (tx) => {
      const contracts = await tx.clients.findMany({ where: { cpf: clientCpf(login) }, select: { id: true } });
      await tx.sessions.deleteMany({ where: { login } });
      await tx.loginAttempts.deleteMany({ where: { id: `login:${login}` } });
      await tx.users.deleteMany({ where: { login } });
      await recordAction(tx, user, contracts.map(({ id }) => id), "Reiniciou o acesso do cliente");
    });
  },
});
