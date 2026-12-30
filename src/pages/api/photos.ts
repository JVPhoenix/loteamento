import { callApi, withErrors } from "@/server/loteamentoApi";

export default withErrors(async (req, res) => {
  if (req.method !== "GET") return res.status(405).end();

  const { status, data } = await callApi(process.env.NEXT_PUBLIC_PHOTOS_API_LINK);
  return res.status(status).json(data);
});
