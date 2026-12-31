import { firstName, MANAGERS, requireRole } from "@/server/auth";
import { RequestError } from "@/server/errors";
import { handler } from "@/server/handler";
import { registerPayment, undoPayment } from "@/server/payments";
import { paymentError } from "@/utils/payment";

const contract = (body: any): [string, number] => {
  if (typeof body?.id !== "string" || !Number.isInteger(body.receipts)) throw new RequestError(400, "Dados inválidos");
  return [body.id, body.receipts];
};

export default handler({
  POST: async (req) => {
    const user = await requireRole(req, MANAGERS);
    const [id, receipts] = contract(req.body);
    const { date, amount, fee } = req.body;
    const error = paymentError({ date, amount, fee });
    if (error) throw new RequestError(400, error);
    return registerPayment(id, receipts, { date, amount, fee }, firstName(user));
  },

  DELETE: async (req) => {
    await requireRole(req, MANAGERS);
    return undoPayment(...contract(req.body));
  },
});
