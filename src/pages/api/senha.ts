import { changePassword, getUser } from "@/server/auth";
import { RequestError } from "@/server/errors";
import { handler } from "@/server/handler";
import { checkPassword } from "@/server/password";
import { passwordError } from "@/utils/login";

export default handler({
  PUT: async (req, res) => {
    const user = await getUser(req);
    if (!user) throw new RequestError(401, "Entre novamente para continuar");
    const { current, password } = req.body ?? {};

    // Com a senha provisória, a pessoa acabou de entrar com ela
    if (!user.mustChange && !(typeof current === "string" && (await checkPassword(current, user.password)))) {
      throw new RequestError(400, "A senha atual está incorreta");
    }
    const error = passwordError(password, user.login);
    if (error) throw new RequestError(400, error);
    await changePassword(res, user.login, password);
  },
});
