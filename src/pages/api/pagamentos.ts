import { firstName, MANAGERS, requireRole } from "@/server/auth";
import { RequestError } from "@/server/errors";
import { handler } from "@/server/handler";
import { changePayment, registerPayment } from "@/server/payments";
import { paymentError, type Payment } from "@/utils/payment";

const contract = (body: any): [string, number] => {
  if (typeof body?.id !== "string" || !Number.isInteger(body.receipts)) throw new RequestError(400, "Dados inválidos");
  return [body.id, body.receipts];
};

const payment = ({ date, amount, fee }: Payment): Payment => {
  const error = paymentError({ date, amount, fee });
  if (error) throw new RequestError(400, error);
  return { date, amount, fee };
};

const position = (body: any): number => {
  if (!Number.isInteger(body.index) || body.index < 0) throw new RequestError(400, "Dados inválidos");
  return body.index;
};

export default handler({
  POST: async (req) => {
    const user = await requireRole(req, MANAGERS);
    const [id, receipts] = contract(req.body);
    return registerPayment(id, receipts, payment(req.body), firstName(user));
  },

  PUT: async (req) => {
    await requireRole(req, MANAGERS);
    return changePayment(...contract(req.body), position(req.body), payment(req.body));
  },

  DELETE: async (req) => {
    await requireRole(req, MANAGERS);
    return changePayment(...contract(req.body), position(req.body));
  },
});
