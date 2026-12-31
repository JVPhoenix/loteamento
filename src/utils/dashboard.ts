import type { ClientsDataInterface } from "@/types";
import { clientStatus } from "./client.ts";
import { amountDue, installmentDueDate, lastInstallment, overdueInstallments } from "./contract.ts";
import { receiptOfPayments } from "./receipts.ts";

// Valores de um mês ("aaaa-mm") ou de um ano ("aaaa")
export interface PeriodTotals {
  period: string;
  // Pelo dia em que o dinheiro entrou
  installments: number; // parcelas, com as multas
  entrances: number; // entradas e vendas à vista
  // Pelo vencimento da parcela
  paid: number;
  open: number; // venceu e não foi paga
  upcoming: number; // ainda vai vencer
}

type Totals = Omit<PeriodTotals, "period">;

const DAY = 24 * 60 * 60 * 1000;

export const monthOf = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

const monthOfText = (date: string) => date.split("-").reverse().slice(0, 2).join("-");

export function addMonths(month: string, count: number): string {
  const [year, number] = month.split("-").map(Number);
  return monthOf(new Date(year, number - 1 + count, 1));
}

export const monthName = (month: string, options: Intl.DateTimeFormatOptions) =>
  new Date(Number(month.slice(0, 4)), Number(month.slice(5)) - 1, 1).toLocaleDateString("pt-BR", options);

// "Janeiro de 2026"
export function monthTitle(month: string): string {
  const text = monthName(month, { month: "long", year: "numeric" });
  return text[0].toUpperCase() + text.slice(1);
}

// Todos os meses, do primeiro ao último com algum valor, inclusive os vazios.
// Pagamentos antigos não têm o valor guardado: vale o da parcela no contrato.
// "alsoMonths" são meses que entram na lista mesmo sem recebimento, como os que só tiveram custos.
export function monthlyTotals(
  clients: ClientsDataInterface[],
  today = new Date(),
  alsoMonths: string[] = [],
): PeriodTotals[] {
  const months = new Map<string, Totals>();
  const add = (month: string, field: keyof Totals, amount: number) => {
    const totals = months.get(month) ?? { installments: 0, entrances: 0, paid: 0, open: 0, upcoming: 0 };
    totals[field] += amount;
    months.set(month, totals);
  };
  for (const month of [monthOf(today), ...alsoMonths]) add(month, "installments", 0);

  for (const client of clients) {
    const { plan, price, entrance, startDate, receipts, rules } = client;
    const payments = client.paymentList.filter(Boolean);

    if (plan > 0) add(monthOfText(startDate), "entrances", entrance || price * 0.1);
    else if (!receipts.length) add(monthOfText(payments[0] ?? startDate), "entrances", price);

    receipts.forEach(({ date, amount, fee }) =>
      add(monthOfText(date), plan > 0 ? "installments" : "entrances", amount + fee),
    );
    if (plan === 0) continue;

    const owners = receiptOfPayments(payments, receipts);
    payments.forEach((date, i) => {
      if (owners[i] === undefined) add(monthOfText(date), "installments", amountDue(client, i + 1));
    });

    // Contrato encerrado ou especial sem regras não tem parcelas a cobrar
    const status = clientStatus(client, today);
    if (status === "desistente" || status === "especial") continue;

    // O adiamento combinado só muda as parcelas em aberto
    const original = { startDate, rules: { ...rules, deferredMonths: null } };
    const overdue = payments.length + overdueInstallments(client, today);
    let credit = Math.max(0, -(rules?.balance ?? 0));
    for (let number = 1; number <= lastInstallment(client); number++) {
      const isPaid = number <= payments.length;
      const month = monthOf(installmentDueDate(isPaid ? original : client, number));
      const due = amountDue(client, number);
      const discount = isPaid ? 0 : Math.min(credit, due);
      credit -= discount;
      add(month, isPaid ? "paid" : number <= overdue ? "open" : "upcoming", due - discount);
    }
  }

  const keys = [...months.keys()].sort();
  const last = keys[keys.length - 1];
  for (let month = keys[0]; month < last; month = addMonths(month, 1)) add(month, "paid", 0);
  return [...months].sort(([a], [b]) => a.localeCompare(b)).map(([period, totals]) => ({ period, ...totals }));
}

export function yearlyTotals(months: PeriodTotals[]): PeriodTotals[] {
  const years = new Map<string, PeriodTotals>();
  for (const { period, ...totals } of months) {
    const key = period.slice(0, 4);
    const year = years.get(key);
    if (!year) years.set(key, { period: key, ...totals });
    else (Object.keys(totals) as (keyof Totals)[]).forEach((field) => (year[field] += totals[field]));
  }
  return [...years.values()];
}

export const sumOf = (list: PeriodTotals[], ...fields: (keyof Totals)[]) =>
  list.reduce((total, item) => total + fields.reduce((sum, field) => sum + item[field], 0), 0);

const agingLimits = [
  { label: "Até 30 dias", days: 30 },
  { label: "31 a 90 dias", days: 90 },
  { label: "91 a 180 dias", days: 180 },
  { label: "181 dias a 1 ano", days: 365 },
  { label: "Mais de 1 ano", days: Infinity },
];

// Divide os atrasados pela parcela mais antiga em aberto de cada contrato
export function overdueByAge(overdue: { client: ClientsDataInterface; amount: number }[], today = new Date()) {
  const groups = agingLimits.map(({ label }) => ({ label, clients: 0, amount: 0 }));
  for (const { client, amount } of overdue) {
    const oldest = installmentDueDate(client, client.paymentList.filter(Boolean).length + 1);
    const days = Math.floor((today.getTime() - oldest.getTime()) / DAY);
    const group = groups[agingLimits.findIndex((limit) => days <= limit.days)];
    group.clients++;
    group.amount += amount;
  }
  return groups;
}
