import { callApi, getRoles, hasRole, MANAGERS, STAFF, withErrors } from "@/server/loteamentoApi";
import { LotesDataInterface, LotesStatus } from "@/types";

const url = process.env.NEXT_PUBLIC_LOTES_API_LINK;

export default withErrors(async (req, res) => {
  const { method = "GET", body } = req;
  if (!["GET", "PUT"].includes(method)) return res.status(405).end();

  const roles = await getRoles(req, res);
  const isStaff = hasRole(roles, STAFF);

  if (method === "GET") {
    const { ok, status, data } = await callApi(url);
    if (!ok || isStaff) return res.status(status).json(data);

    // O público vê os lotes, mas não quem reservou
    return res.status(status).json(
      (data as LotesDataInterface[]).map(({ id, value, label, price, size, phase, situation }) => ({
        id,
        value,
        label,
        price,
        size,
        phase,
        situation,
      }))
    );
  }

  if (!isStaff) return res.status(403).end();
  if (typeof body?.id !== "string") return res.status(400).end();
  if (body.situation === LotesStatus.Sold && !hasRole(roles, MANAGERS)) return res.status(403).end();

  // Só os campos de reserva podem ser alterados pelo site
  const { id, situation, reservedBy, reservedFor, reservedForContact, reservedDate } = body;
  const { status, data } = await callApi(url, "PUT", {
    id,
    situation,
    reservedBy,
    reservedFor,
    reservedForContact,
    reservedDate,
  });
  return res.status(status).json(data);
});
