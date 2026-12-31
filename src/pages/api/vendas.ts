import { firstName, MANAGERS, requireRole } from "@/server/auth";
import { RequestError } from "@/server/errors";
import { handler } from "@/server/handler";
import { createSale } from "@/server/sales";
import { saleBody, saleErrors } from "@/utils/sale";

export default handler({
  POST: async (req) => {
    const user = await requireRole(req, MANAGERS);
    if (!req.body || Object.keys(saleErrors(req.body)).length) {
      throw new RequestError(400, "Confira os dados da venda");
    }
    const sale = saleBody(req.body);
    if (new Set(sale.loteIds).size !== sale.loteIds.length) throw new RequestError(400, "Há um lote repetido na venda");
    return createSale(sale, firstName(user));
  },
});
