import { firstName, MANAGERS, requireRole } from "@/server/auth";
import { db } from "@/server/db";
import { RequestError } from "@/server/errors";
import { handler } from "@/server/handler";
import { expenseError, type Expense } from "@/utils/expense";

const expense = (body: any): Expense => {
  const { date, category, description, amount } = body ?? {};
  const error = expenseError({ date, category, description, amount });
  if (error) throw new RequestError(400, error);
  return { date, category, description: description.trim(), amount: Math.round(amount * 100) / 100 };
};

const readId = (body: any): string => {
  if (typeof body?.id !== "string" || !/^[0-9a-f]{24}$/.test(body.id)) throw new RequestError(400, "Dados inválidos");
  return body.id;
};

const found = ({ count }: { count: number }) => {
  if (!count) throw new RequestError(404, "Este custo já foi apagado. Atualize a página.");
};

export default handler({
  GET: async (req) => {
    const [, expenses] = await Promise.all([requireRole(req, MANAGERS), db.expenses.findMany()]);
    return expenses;
  },

  POST: async (req) => {
    const user = await requireRole(req, MANAGERS);
    await db.expenses.create({ data: { ...expense(req.body), registeredBy: firstName(user) } });
  },

  PUT: async (req) => {
    await requireRole(req, MANAGERS);
    found(await db.expenses.updateMany({ where: { id: readId(req.body) }, data: expense(req.body) }));
  },

  DELETE: async (req) => {
    await requireRole(req, MANAGERS);
    found(await db.expenses.deleteMany({ where: { id: readId(req.body) } }));
  },
});
