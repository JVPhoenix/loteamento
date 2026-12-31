import { clientCpf, confirmPassword, firstName, readLogin, readName, requireRole, STAFF } from "@/server/auth";
import { db } from "@/server/db";
import { ConflictError, RequestError } from "@/server/errors";
import { handler } from "@/server/handler";
import { LotesStatus } from "@/types";
import { passwordError } from "@/utils/login";

// A pessoa da equipe muda o próprio nome e login. O cargo não muda aqui, e a senha em /api/senha.
export default handler({
  GET: async (req) => {
    const { login, name, role } = await requireRole(req, STAFF);
    return { login, name, role };
  },

  PUT: async (req) => {
    const user = await requireRole(req, STAFF);
    const login = readLogin(req.body);
    const name = readName(req.body);
    const newLogin = login !== user.login;
    if (newLogin && !(await confirmPassword(user, req.body.current))) {
      throw new RequestError(400, "Para trocar o login, informe a senha atual correta");
    }
    if (newLogin && passwordError(req.body.current, login)) throw new RequestError(400, "O login não pode ser igual à senha");

    await db.$transaction(async (tx) => {
      const before = firstName(user);
      const after = firstName({ name });
      if (after !== before) {
        // As reservas são ligadas ao primeiro nome, então ele não pode passar a ser o de outra pessoa
        const others = (await tx.users.findMany({ where: { role: { in: STAFF }, login: { not: user.login } } })).map(firstName);
        if (others.includes(after)) throw new ConflictError(`Já existe outra pessoa na equipe com o nome ${after}`);
        if (!others.includes(before)) {
          await tx.lotes.updateMany({
            where: { situation: LotesStatus.Blocked, reservedBy: before },
            data: { reservedBy: after },
          });
        }
      }
      if (!newLogin) return tx.users.update({ where: { login }, data: { name } });

      if (await tx.users.findUnique({ where: { login } })) throw new ConflictError("Já existe alguém com este login");
      // Com o CPF de um cliente, a pessoa tiraria o acesso dele
      if (/^\d{11}$/.test(login) && (await tx.clients.findFirst({ where: { cpf: clientCpf(login) } }))) {
        throw new ConflictError("Este CPF é de um cliente. Use um nome de usuário.");
      }
      await tx.users.create({ data: { ...user, login, name } });
      await tx.users.delete({ where: { login: user.login } });
      return tx.sessions.updateMany({ where: { login: user.login }, data: { login } });
    });
  },
});
