import { callApi, withErrors } from "@/server/loteamentoApi";
import { ClientsDataInterface } from "@/types";

const digits = (value: unknown) => (typeof value === "string" ? value.replace(/\D/g, "") : "");

// Consulta pública: devolve apenas os contratos de quem informou CPF e nascimento (dd-mm-aaaa) corretos.
// POST para que o CPF não apareça em URLs e logs.
export default withErrors(async (req, res) => {
  if (req.method !== "POST") return res.status(405).end();

  const cpf = digits(req.body?.cpf);
  const birth = digits(req.body?.birth);
  if (cpf.length !== 11 || birth.length !== 8) return res.status(400).end();

  const { ok, data } = await callApi(process.env.NEXT_PUBLIC_CLIENTS_API_LINK);
  if (!ok) return res.status(502).end();

  return res
    .status(200)
    .json(
      (data as ClientsDataInterface[]).filter(
        (client) => digits(client.cpf) === cpf && digits(client.birth) === birth
      )
    );
});
