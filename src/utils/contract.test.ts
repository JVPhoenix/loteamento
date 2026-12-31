import assert from "node:assert/strict";
import { test } from "node:test";
import {
  applyPayment,
  cleanRules,
  debtBalance,
  financedPrice,
  installmentDueDate,
  installmentValue,
  isPaidOff,
  isValidRules,
  nextInstallment,
  overdueAmount,
  overdueInstallments,
  paymentDue,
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
    assert.equal(br(installmentDueDate({ startDate }, 1)), `${d}/${m}/${y}`);
  }
});

test("data-base: dia 1º, virada de ano e dia que não existe no mês anterior", () => {
  assert.equal(startDateFromFirstInstallment("2026-03-01"), "01-02-2026");
  assert.equal(startDateFromFirstInstallment("2026-01-15"), "15-12-2025");
  assert.equal(startDateFromFirstInstallment("2026-03-31"), "31-02-2026");
});

test("vencimento no dia 31 usa o último dia dos meses curtos e depois volta ao 31", () => {
  const dates = [1, 2, 3, 12, 13].map((n) => br(installmentDueDate({ startDate: "31-12-2025" }, n)));
  assert.deepEqual(dates, ["31/01/2026", "28/02/2026", "31/03/2026", "31/12/2026", "31/01/2027"]);
  assert.equal(br(installmentDueDate({ startDate: "31-12-2027" }, 2)), "29/02/2028");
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

test("parcela a cada 6 meses", () => {
  // 30/04 e 30/10 de cada ano, com 8 parcelas pagas
  const half = contract(8, { plan: 12, startDate: "30-03-2023", rules: { interval: 6 } });
  assert.deepEqual([1, 2, 3, 9].map((n) => br(installmentDueDate(half, n))), [
    "30/04/2023",
    "30/10/2023",
    "30/04/2024",
    "30/04/2027",
  ]);
  assert.equal(overdueInstallments(half, day("2027-04-30")), 0);
  assert.equal(overdueInstallments(half, day("2027-05-01")), 1);
  assert.equal(overdueInstallments(half, day("2027-10-31")), 2);
});

test("acordo que joga as parcelas para o fim", () => {
  const agreed = contract(17, { startDate: "05-10-2023", plan: 48, rules: { deferredMonths: 8 } });
  assert.equal(br(installmentDueDate(agreed, 18)), "05/12/2025");
  assert.equal(overdueInstallments(agreed, day("2025-12-05")), 0);
  assert.equal(overdueInstallments(agreed, day("2025-12-06")), 1);
});

test("novo dia de vencimento", () => {
  const moved = contract(10, { startDate: "25-01-2026", plan: 60, rules: { dueDay: 10 } });
  assert.equal(br(installmentDueDate(moved, 1)), "10/02/2026");
  assert.equal(br(installmentDueDate({ startDate: "10-01-2026", rules: { dueDay: 30 } }, 1)), "28/02/2026");
});

test("contrato sem reajuste mantém a parcela fixa", () => {
  const fixed = contract(24, { rules: { noReadjust: true } });
  near(debtBalance(fixed, day("2026-01-20")), 12000);
  near(overdueAmount(fixed, day("2028-03-11")), 2000);
});

test("adicional entra só nas parcelas combinadas e não é reajustado", () => {
  const extra = contract(11, { rules: { surcharges: [{ amount: 100, from: 12, to: 13 }] } });
  // 12ª: 1000 + 100; 13ª: 1050 + 100; 14ª: 1050
  near(overdueAmount(extra, day("2027-03-11")), 3300);
  near(debtBalance(extra, day("2026-01-20")), 25000 + 200);
  const untilEnd = contract(34, { rules: { surcharges: [{ amount: 100, from: 14 }] } });
  near(debtBalance(untilEnd, day("2026-01-20")), 2 * 1102.5 + 200);
});

test("adicional com reajuste sobe 5% a cada 12 parcelas dele", () => {
  const rules = { surcharges: [{ amount: 100, from: 5, readjust: true }] };
  // 16ª: 1050 + 100; 17ª: 1050 + 105
  near(overdueAmount(contract(15, { rules }), day("2027-06-11")), 1050 + 100 + 1050 + 105);
  // Próxima é a 3ª, antes do adicional começar: 32 parcelas com o adicional ainda sem reajuste
  near(debtBalance(contract(2, { rules }), day("2026-01-20")), 34000 + 3200);
});

test("adicional que continua depois do fim do plano", () => {
  // Plano de 36 parcelas (última em 10/01/2029) e adicional até a 38ª
  const rules = { surcharges: [{ amount: 100, from: 27, to: 38 }] };
  assert.equal(isPaidOff(contract(36, { rules })), false);
  assert.equal(isPaidOff(contract(38, { rules })), true);
  assert.equal(br(installmentDueDate(contract(36, { rules }), 38)), "10/03/2029");
  near(debtBalance(contract(36, { rules }), day("2029-01-20")), 200);
  assert.equal(overdueInstallments(contract(36, { rules }), day("2029-02-10")), 0);
  near(overdueAmount(contract(36, { rules }), day("2029-02-11")), 100);
  near(overdueAmount(contract(36, { rules }), day("2029-12-31")), 200);
  near(debtBalance(contract(35, { rules }), day("2029-01-05")), 1102.5 + 300);
  assert.equal(isPaidOff(contract(0, { plan: 0, rules })), true);
  assert.equal(debtBalance(contract(0, { plan: 0, rules })), 0);
});

test("saldo avulso soma na dívida, crédito desconta, e nenhum conta como atraso", () => {
  const today = day("2026-01-20");
  near(debtBalance(contract(35, { rules: { balance: 300 } }), today), 1102.5 + 300);
  near(debtBalance(contract(35, { rules: { balance: -100 } }), today), 1102.5 - 100);
  assert.equal(overdueAmount(contract(35, { rules: { balance: 300 } }), today), 0);
  assert.equal(isPaidOff(contract(36, { rules: { balance: 300 } })), false);
  assert.equal(isPaidOff(contract(36, { rules: { balance: -100 } })), true);
});

test("regras vazias não mudam nada", () => {
  const today = day("2028-06-15");
  const empty = { interval: null, noReadjust: null, deferredMonths: null, balance: null, surcharges: [] };
  for (const paid of [0, 11, 24, 36]) {
    for (const rules of [null, {}, empty]) {
      assert.equal(overdueInstallments(contract(paid, { rules }), today), overdueInstallments(contract(paid), today));
      near(debtBalance(contract(paid, { rules }), today), debtBalance(contract(paid), today));
    }
  }
  assert.equal(cleanRules(empty), null);
  assert.equal(cleanRules({ interval: 1 }), null);
});

test("regras inválidas são recusadas", () => {
  assert.ok(isValidRules({}));
  assert.ok(isValidRules({ interval: 6, balance: -158.76, surcharges: [{ amount: 450, from: 13, to: 13 }] }));
  const invalid = [
    null,
    "texto",
    { interval: 0 },
    { interval: 1.5 },
    { dueDay: 32 },
    { surcharges: [null] },
    { surcharges: [{ amount: 10, from: 1, readjust: "sim" }] },
    { surcharges: [{}] },
    { deferredMonths: -1 },
    { balance: NaN },
    { balance: "10" },
    { noReadjust: "sim" },
    { surcharges: [{ amount: 10, from: 5, to: 4 }] },
    { surcharges: [{ amount: 10, from: 0 }] },
    { outro: 1 },
  ];
  invalid.forEach((rules) => assert.equal(isValidRules(rules), false, JSON.stringify(rules)));
});

// 36x de R$ 1.000, com a 1ª em 10/02/2026
const feb = day("2026-02-10");

test("pagamento exato quita uma parcela e não muda o saldo", () => {
  assert.deepEqual(applyPayment(contract(0), 1000, feb), { installments: 1, balance: 0 });
  assert.equal(paymentDue(contract(0)), 1000);
});

test("quem paga a mais fica com crédito, que desconta da próxima parcela", () => {
  assert.deepEqual(applyPayment(contract(0), 1300, feb), { installments: 1, balance: -300 });
  const credited = contract(1, { rules: { balance: -300 } });
  assert.equal(paymentDue(credited), 700);
  near(nextInstallment(credited, feb)!.amount, 700);
  assert.deepEqual(applyPayment(credited, 700, feb), { installments: 1, balance: 0 });
});

test("pagamento menor que a parcela vira crédito e diminui o atraso", () => {
  assert.deepEqual(applyPayment(contract(0), 400, feb), { installments: 0, balance: -400 });
  near(overdueAmount(contract(0, { rules: { balance: -400 } }), day("2026-02-20")), 600);
});

test("um pagamento pode quitar várias parcelas", () => {
  assert.deepEqual(applyPayment(contract(0), 3500, feb), { installments: 3, balance: -500 });
});

test("o que sobra paga primeiro o saldo avulso que o cliente deve", () => {
  assert.deepEqual(applyPayment(contract(0, { rules: { balance: 75 } }), 1075, feb), { installments: 1, balance: 0 });
  assert.deepEqual(applyPayment(contract(0, { rules: { balance: 75 } }), 1050, feb), { installments: 1, balance: 25 });
  assert.deepEqual(applyPayment(contract(0, { rules: { balance: 75 } }), 1100, feb), { installments: 1, balance: -25 });
});

test("pagar o saldo devedor inteiro quita o contrato, inclusive com centavos quebrados", () => {
  for (const price of [36000, 22000, 24851.05, 18500]) {
    for (const plan of [12, 36, 48, 60]) {
      for (const paid of [0, 5, 11]) {
        const data = contract(paid, { price, plan, rules: { balance: 50 } });
        const debt = Math.round(debtBalance(data, feb) * 100) / 100;
        assert.deepEqual(applyPayment(data, debt, feb), { installments: plan - paid, balance: 0 });
      }
    }
  }
});

test("pagar uma parcela por vez, no valor arredondado, quita o plano sem sobrar crédito", () => {
  let data = contract(0, { price: 22000, plan: 48 });
  for (let i = 0; i < 48; i++) {
    const { installments, balance } = applyPayment(data, paymentDue(data), feb);
    assert.deepEqual({ installments, balance }, { installments: 1, balance: 0 });
    data = { ...data, paymentList: Array(i + 1).fill("10-02-2026") };
  }
  assert.ok(isPaidOff(data));
});

test("contrato à vista só tem o saldo avulso para pagar", () => {
  const data = contract(0, { plan: 0, rules: { balance: 300 } });
  assert.equal(paymentDue(data), 300);
  assert.deepEqual(applyPayment(data, 300, feb), { installments: 0, balance: 0 });
});
