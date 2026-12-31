import assert from "node:assert/strict";
import { test } from "node:test";
import type { ClientsDataInterface } from "@/types";
import { overdueAmount } from "./contract.ts";
import { addMonths, monthlyTotals, monthTitle, overdueByAge, sumOf, yearlyTotals } from "./dashboard.ts";

const today = new Date(2026, 5, 20); // 20/06/2026
const near = (actual: number, expected: number) =>
  assert.ok(Math.abs(actual - expected) < 0.005, `${actual} deveria ser ${expected}`);

// 12 parcelas de R$ 1.000, a 1ª em 10/02/2026, com entrada de R$ 1.200
const client = (changes = {}) =>
  ({
    price: 12000,
    plan: 12,
    startDate: "10-01-2026",
    paymentList: [""],
    receipts: [],
    status: true,
    standard: true,
    ...changes,
  }) as unknown as ClientsDataInterface;

const month = (clients: ClientsDataInterface[], period: string) => {
  const found = monthlyTotals(clients, today).find((item) => item.period === period);
  assert.ok(found, `faltou ${period}`);
  return found;
};

test("a entrada conta no mês da data-base, e a parcela no mês em que foi paga", () => {
  const clients = [client({ paymentList: ["10-02-2026", "05-04-2026"] })];
  near(month(clients, "2026-01").entrances, 1200);
  near(month(clients, "2026-02").installments, 1000);
  near(month(clients, "2026-03").installments, 0);
  near(month(clients, "2026-04").installments, 1000);
  near(month([client({ entrance: 5000 })], "2026-01").entrances, 5000);
});

test("pelo vencimento: pagas, em aberto e a vencer", () => {
  const clients = [client({ paymentList: ["10-02-2026", "05-04-2026"] })];
  near(month(clients, "2026-03").paid, 1000);
  near(month(clients, "2026-04").open, 1000);
  near(month(clients, "2026-06").open, 1000);
  near(month(clients, "2026-07").upcoming, 1000);
  assert.equal(monthlyTotals(clients, today).at(-1)?.period, "2027-01");
});

test("usa o valor recebido quando ele existe, com a multa, sem contar a parcela duas vezes", () => {
  const receipt = { date: "05-03-2026", amount: 1500, fee: 20, installments: 1, balanceChange: -500, registeredBy: "" };
  const clients = [
    client({ paymentList: ["10-02-2026", "05-03-2026"], receipts: [receipt], rules: { balance: -500 } }),
  ];
  near(month(clients, "2026-02").installments, 1000);
  near(month(clients, "2026-03").installments, 1520);
});

test("o total em aberto é igual ao total atrasado, mesmo com crédito e adiamento", () => {
  for (const rules of [null, { balance: -500 }, { balance: -2500 }, { balance: 300 }, { deferredMonths: 2 }, { interval: 2 }]) {
    const item = client({ paymentList: ["10-02-2026"], rules });
    near(sumOf(monthlyTotals([item], today), "open"), overdueAmount(item, today));
  }
});

test("o crédito que sobra desconta das próximas parcelas", () => {
  const item = client({ paymentList: Array(5).fill("10-02-2026"), rules: { balance: -1500 } });
  const totals = monthlyTotals([item], today);
  near(sumOf(totals, "upcoming"), 5500);
  near(month([item], "2026-07").upcoming, 0);
  near(month([item], "2026-08").upcoming, 500);
});

test("adiamento não muda o vencimento das parcelas já pagas", () => {
  const item = client({ paymentList: ["10-02-2026"], rules: { deferredMonths: 12 } });
  near(month([item], "2026-02").paid, 1000);
  near(month([item], "2027-03").upcoming, 1000);
});

test("à vista conta o preço uma vez só", () => {
  near(month([client({ plan: 0 })], "2026-01").entrances, 12000);
  near(month([client({ plan: 0, paymentList: ["03-03-2026"] })], "2026-03").entrances, 12000);
  assert.equal(sumOf(monthlyTotals([client({ plan: 0 })], today), "paid", "open", "upcoming"), 0);
});

test("contrato encerrado ou especial sem regras: só conta o que foi recebido", () => {
  for (const changes of [{ status: false }, { standard: false }]) {
    const totals = monthlyTotals([client({ paymentList: ["10-02-2026"], ...changes })], today);
    near(sumOf(totals, "installments", "entrances"), 2200);
    assert.equal(sumOf(totals, "paid", "open", "upcoming"), 0);
  }
});

test("lista todos os meses, soma por ano e funciona sem clientes", () => {
  const totals = monthlyTotals([client()], today);
  assert.equal(totals.length, 13);
  assert.deepEqual(yearlyTotals(totals).map(({ period }) => period), ["2026", "2027"]);
  near(sumOf(yearlyTotals(totals), "open", "upcoming"), sumOf(totals, "open", "upcoming"));
  near(sumOf(totals, "open", "upcoming"), 12000);
  assert.deepEqual(monthlyTotals([], today).map(({ period }) => period), ["2026-06"]);
  assert.equal(monthlyTotals([], today, ["2026-01"]).length, 6);
  assert.equal(addMonths("2026-01", -1), "2025-12");
  assert.equal(monthTitle("2026-03"), "Março de 2026");
});

test("atrasados por tempo, pela parcela mais antiga", () => {
  const item = (startDate: string) => ({ client: client({ startDate }), amount: 100 });
  const groups = overdueByAge([item("21-04-2026"), item("20-04-2026"), item("10-01-2024"), item("10-01-2024")], today);
  assert.deepEqual(groups.map(({ clients }) => clients), [1, 1, 0, 0, 2]);
  assert.equal(groups[4].amount, 200);
});
