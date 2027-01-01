import { MANAGERS, requireRole } from "@/server/auth";
import { RequestError } from "@/server/errors";
import { handler } from "@/server/handler";
import { savePerson } from "@/server/person";
import { UserRoles } from "@/types";
import { adminFields, personDetails, personErrors, personFields, type PersonChange } from "@/utils/person";

const known: string[] = [...personFields, ...personDetails];

// Dados pessoais de um cliente já cadastrado. "change" traz só o que mudou.
export default handler({
  PUT: async (req) => {
    const user = await requireRole(req, MANAGERS);
    const { id, change, everyContract } = req.body ?? {};
    if (typeof id !== "string" || !/^[0-9a-f]{24}$/.test(id) || typeof change !== "object" || !change) {
      throw new RequestError(400, "Dados inválidos");
    }
    const keys = Object.keys(change);
    if (!keys.length || !keys.every((key) => known.includes(key) && typeof change[key] === "string")) {
      throw new RequestError(400, "Dados inválidos");
    }
    const clean: PersonChange = Object.fromEntries(keys.map((key) => [key, change[key].trim()]));
    const [error] = Object.values(personErrors(clean));
    if (error) throw new RequestError(400, error);
    if (user.role !== UserRoles.Admins && adminFields.some((key) => key in clean)) {
      throw new RequestError(403, "Só um administrador pode mudar o CPF e o nascimento");
    }
    await savePerson(user, id, clean, everyContract === true);
  },
});
