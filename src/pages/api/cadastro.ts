import { requireRole } from "@/server/auth";
import { RequestError } from "@/server/errors";
import { handler } from "@/server/handler";
import { savePerson } from "@/server/person";
import { UserRoles } from "@/types";
import { personDetails, personErrors, personFields, type PersonChange } from "@/utils/person";

const known: string[] = [...personFields, ...personDetails];

// Dados pessoais de um cliente já cadastrado. Só administrador muda. "change" traz só o que mudou.
export default handler({
  PUT: async (req) => {
    const user = await requireRole(req, [UserRoles.Admins]);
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
    await savePerson(user, id, clean, everyContract === true);
  },
});
