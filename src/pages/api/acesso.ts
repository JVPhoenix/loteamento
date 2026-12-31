import { MANAGERS, requireRole } from "@/server/auth";
import { db } from "@/server/db";
import { RequestError } from "@/server/errors";
import { handler } from "@/server/handler";
import { UserRoles } from "@/types";
import { digits } from "@/utils/login";

// O cliente esqueceu a senha: o acesso volta a ser CPF e data de nascimento
export default handler({
  DELETE: async (req) => {
    await requireRole(req, MANAGERS);
    const login = digits(req.body?.cpf);
    if (login.length !== 11) throw new RequestError(400, "CPF inválido");
    if (await db.users.findFirst({ where: { OR: [{ login }, { cpf: login }], role: { not: UserRoles.Users } } })) {
      throw new RequestError(409, "Este CPF é de alguém da equipe. A senha é trocada na tela Equipe.");
    }
    await db.$transaction([
      db.sessions.deleteMany({ where: { login } }),
      db.loginAttempts.deleteMany({ where: { id: `login:${login}` } }),
      db.users.deleteMany({ where: { login } }),
    ]);
  },
});
