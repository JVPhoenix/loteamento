import { callApi, getRoles, hasRole, MANAGERS, withErrors } from "@/server/loteamentoApi";
import { saleBody, saleErrors } from "@/utils/sale";
import { getSession } from "@auth0/nextjs-auth0";

const clientsUrl = process.env.NEXT_PUBLIC_CLIENTS_API_LINK;

export default withErrors(async (req, res) => {
  if (req.method !== "POST") return res.status(405).end();
  if (!hasRole(await getRoles(req, res), MANAGERS)) return res.status(403).end();
  if (!req.body || Object.keys(saleErrors(req.body)).length) {
    return res.status(400).json({ message: "Confira os dados da venda" });
  }

  const session = await getSession(req, res);
  const soldBy = session?.user.name?.split(" ")[0];
  // Mesma API dos clientes, em outra rota
  const url = clientsUrl && new URL("salesData", clientsUrl).href;
  const { status, data } = await callApi(url, "POST", { ...saleBody(req.body), soldBy });
  return res.status(status).json(data);
});
