import { endSession, getUser, signIn } from "@/server/auth";
import { RequestError } from "@/server/errors";
import { handler } from "@/server/handler";
import type { Users } from "@prisma/client";

const visible = (user: Users | null) => user && { name: user.name, role: user.role, mustChange: user.mustChange };

export default handler({
  GET: async (req) => ({ user: visible(await getUser(req)) }),

  POST: async (req, res) => {
    const { login, password } = req.body ?? {};
    if (typeof login !== "string" || typeof password !== "string" || !login.trim() || !password) {
      throw new RequestError(400, "Informe o login e a senha");
    }
    if (login.length > 100 || password.length > 200) throw new RequestError(400, "Login ou senha incorretos");
    return { user: visible(await signIn(req, res, login, password)) };
  },

  DELETE: endSession,
});
