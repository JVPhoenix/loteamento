import { isRealDate, parseDate } from "./payment.ts";

export interface Expense {
  date: string; // dd-mm-aaaa
  category: string;
  description: string;
  amount: number;
}

export interface SavedExpense extends Expense {
  id: string;
  registeredBy: string;
}

export const expenseCategories = [
  "Comissão",
  "Obras e manutenção",
  "Impostos e taxas",
  "Salários",
  "Divulgação",
  "Escritório",
  "Outros",
];

const DAY = 24 * 60 * 60 * 1000;

// Usada na tela e no servidor
export function expenseError(expense: Expense, today = new Date()): string {
  const { date, category, description, amount } = expense ?? {};
  if (!date) return "Informe a data";
  if (!isRealDate(date, 2015)) return "A data não existe";
  // Um dia de folga, porque o servidor usa outro fuso horário
  if (parseDate(date).getTime() > today.getTime() + DAY) return "A data não pode ser no futuro";
  if (!expenseCategories.includes(category)) return "Escolha o tipo de custo";
  if (typeof description !== "string" || !description.trim()) return "Descreva o custo";
  if (description.length > 200) return "A descrição passou de 200 letras";
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount < 0.01 || amount > 1e7) return "Informe o valor";
  return "";
}

// "05-03-2026" vira "2026-03"
export const expenseMonth = ({ date }: Pick<Expense, "date">) => date.split("-").reverse().slice(0, 2).join("-");

// Soma de um mês ("aaaa-mm") ou de um ano ("aaaa")
export const costsIn = (expenses: Expense[], period: string) =>
  expenses.reduce((total, expense) => total + (expenseMonth(expense).startsWith(period) ? expense.amount : 0), 0);

// Os mais recentes primeiro
export const sortExpenses = <T extends Expense>(expenses: T[]) =>
  [...expenses].sort((a, b) => parseDate(b.date).getTime() - parseDate(a.date).getTime());

export function costsByCategory(expenses: Expense[]) {
  const totals = new Map<string, number>();
  for (const { category, amount } of expenses) totals.set(category, (totals.get(category) ?? 0) + amount);
  return [...totals].map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount);
}
