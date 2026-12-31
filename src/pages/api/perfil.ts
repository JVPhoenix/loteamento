import { checkAvailable, confirmPassword, firstName, readLogin, readName, requireRole, STAFF } from "@/server/auth";
import { db } from "@/server/db";
import { ConflictError, RequestError } from "@/server/errors";
import { handler } from "@/server/handler";
import { LotesStatus } from "@/types";
import { digits, passwordError } from "@/utils/login";

// A pessoa da equipe muda o próprio nome, login e CPF. O cargo não muda aqui, e a senha em /api/senha.
export default handler({
  GET: async (req) => {
    const { login, name, role, cpf } = await requireRole(req, STAFF);
    return { login, name, role, cpf: cpf ?? "" };
  },

  PUT: async (req) => {
    const user = await requireRole(req, STAFF);
    const login = readLogin(req.body);
    const name = readName(req.body);
    const newLogin = login !== user.login;
    // Sem o campo, o CPF continua como estava
    const cpf = req.body.cpf === undefined ? user.cpf : digits(req.body.cpf) || null;
    if (cpf && cpf.length !== 11) throw new RequestError(400, "O CPF precisa ter 11 números");
    const newCpf = cpf !== user.cpf;
    if ((newLogin || newCpf) && !(await confirmPassword(user, req.body.current))) {
      throw new RequestError(400, "Para trocar o login ou o CPF, informe a senha atual correta");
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
      if (newCpf && cpf && cpf !== login) await checkAvailable(tx, cpf, user.login);
      if (!newLogin) return tx.users.update({ where: { login }, data: { name, cpf } });

      await checkAvailable(tx, login, user.login);
      await tx.users.create({ data: { ...user, login, name, cpf } });
      await tx.users.delete({ where: { login: user.login } });
      return tx.sessions.updateMany({ where: { login: user.login }, data: { login } });
    });
  },
});
