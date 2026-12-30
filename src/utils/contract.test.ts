import assert from "node:assert/strict";
import { test } from "node:test";
import {
  debtBalance,
  financedPrice,
  installmentDueDate,
  installmentValue,
  isPaidOff,
  overdueAmount,
  overdueInstallments,
  startDateFromFirstInstallment,
} from "./contract.ts";

const day = (date: string) => new Date(`${date}T12:00:00`);
const br = (date: Date) => date.toLocaleDateString("pt-BR");
const near = (actual: number, expected: number) =>
  assert.ok(Math.abs(actual - expected) < 0.005, `${actual} deveria ser ${expected}`);

const contract = (paid: number, changes = {}) => ({
  price: 36000,
  plan: 36,
  startDate: "10-01-2026",
  paymentList: paid ? Array(paid).fill("10-02-2026") : [""],
  ...changes,
});

test("a 1ª parcela vence na data informada, em todos os dias de 4 anos", () => {
  for (let date = new Date(2024, 0, 1); date.getFullYear() < 2028; date.setDate(date.getDate() + 1)) {
    const [d, m, y] = br(date).split("/");
    const startDate = startDateFromFirstInstallment(`${y}-${m}-${d}`);
    assert.equal(br(installmentDueDate(startDate, 1)), `${d}/${m}/${y}`);
  }
});

test("data-base: dia 1º, virada de ano e dia que não existe no mês anterior", () => {
  assert.equal(startDateFromFirstInstallment("2026-03-01"), "01-02-2026");
  assert.equal(startDateFromFirstInstallment("2026-01-15"), "15-12-2025");
  assert.equal(startDateFromFirstInstallment("2026-03-31"), "31-02-2026");
});

test("vencimento no dia 31 usa o último dia dos meses curtos e depois volta ao 31", () => {
  const dates = [1, 2, 3, 12, 13].map((n) => br(installmentDueDate("31-12-2025", n)));
  assert.deepEqual(dates, ["31/01/2026", "28/02/2026", "31/03/2026", "31/12/2026", "31/01/2027"]);
  assert.equal(br(installmentDueDate("31-12-2027", 2)), "29/02/2028");
});

test("parcela só atrasa no dia seguinte ao vencimento, a qualquer hora do dia", () => {
  assert.equal(overdueInstallments(contract(1), new Date(2026, 2, 10, 0, 0)), 0);
  assert.equal(overdueInstallments(contract(1), new Date(2026, 2, 10, 23, 59)), 0);
  assert.equal(overdueInstallments(contract(1), new Date(2026, 2, 11, 0, 0)), 1);
});

test("cliente que nunca pagou conta desde a 1ª parcela", () => {
  assert.equal(overdueInstallments(contract(0), day("2026-02-10")), 0);
  assert.equal(overdueInstallments(contract(0), day("2026-02-11")), 1);
  assert.equal(overdueInstallments(contract(0), day("2026-04-11")), 3);
});

test("atraso com vencimento 31 respeita o último dia de cada mês", () => {
  const late = contract(1, { startDate: "31-12-2025" });
  assert.equal(overdueInstallments(late, day("2026-02-28")), 0);
  assert.equal(overdueInstallments(late, day("2026-03-01")), 1);
  assert.equal(overdueInstallments(late, day("2026-03-31")), 1);
  assert.equal(overdueInstallments(late, day("2026-04-01")), 2);
});

test("atraso não passa das parcelas que faltam", () => {
  assert.equal(overdueInstallments(contract(34), day("2040-01-01")), 2);
  assert.equal(overdueInstallments(contract(36), day("2040-01-01")), 0);
});

test("quitado: à vista ou com todas as parcelas pagas", () => {
  assert.equal(isPaidOff(contract(0, { plan: 0 })), true);
  assert.equal(isPaidOff(contract(35)), false);
  assert.equal(isPaidOff(contract(36)), true);
  assert.equal(isPaidOff(contract(37)), true);
  assert.equal(isPaidOff(contract(0, { plan: 1 })), false);
});

test("valor financiado com entrada padrão e com outra entrada", () => {
  near(financedPrice({ price: 36000 }), 36000);
  near(financedPrice({ price: 36000, entrance: null }), 36000);
  near(financedPrice({ price: 36000, entrance: 5000 }), 34600);
});

test("parcela sobe 5% a cada 12 parcelas", () => {
  const values = [1, 12, 13, 24, 25, 36].map((n) => installmentValue(36000, 36, n));
  [1000, 1000, 1050, 1050, 1102.5, 1102.5].forEach((expected, i) => near(values[i], expected));
  assert.equal(installmentValue(36000, 0, 1), 0);
});

test("atraso que atravessa o reajuste soma cada parcela pelo seu valor", () => {
  // Pagou 11: a 12ª custa 1000, a 13ª e a 14ª custam 1050
  near(overdueAmount(contract(11), day("2027-03-11")), 3100);
});

test("saldo devedor inclui os reajustes já aplicados", () => {
  const today = day("2026-01-20");
  near(debtBalance(contract(0), today), 36000);
  near(debtBalance(contract(11), today), 25000);
  near(debtBalance(contract(12), today), 24 * 1050);
  near(debtBalance(contract(24), today), 12 * 1102.5);
  near(debtBalance(contract(36), today), 0);
  near(debtBalance(contract(0, { plan: 0 }), today), 0);
  // Pagou 11 e a próxima a vencer é a 15ª: 1 parcela de 1000 e 24 de 1050
  near(debtBalance(contract(11), day("2027-03-11")), 1000 + 24 * 1050);
});
