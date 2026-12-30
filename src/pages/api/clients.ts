import { callApi, getRoles, hasRole, MANAGERS, STAFF, withErrors } from "@/server/loteamentoApi";
import { UserRoles } from "@/types";
import { isValidRules } from "@/utils/contract";

const url = process.env.NEXT_PUBLIC_CLIENTS_API_LINK;

export default withErrors(async (req, res) => {
  const { method = "GET", body } = req;
  if (!["GET", "POST", "PUT"].includes(method)) return res.status(405).end();

  const roles = await getRoles(req, res);
  if (!hasRole(roles, method === "GET" ? STAFF : MANAGERS)) return res.status(403).end();

  if (method === "GET") {
    const { status, data } = await callApi(url);
    return res.status(status).json(data);
  }

  if (body?.rules != null && !isValidRules(body.rules)) return res.status(400).end();

  if (method === "PUT") {
    if (typeof body?.id !== "string") return res.status(400).end();
    // Reativar um cliente é exclusivo dos administradores
    if (body.status === true && !hasRole(roles, [UserRoles.Admins])) return res.status(403).end();
  }

  const { status, data } = await callApi(url, method, body);
  return res.status(status).json(data);
});
