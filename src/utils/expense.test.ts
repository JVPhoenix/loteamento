import assert from "node:assert/strict";
import { test } from "node:test";
import { costsByCategory, costsIn, expenseError, sortExpenses } from "./expense.ts";

const today = new Date(2026, 5, 20);
const expense = (changes = {}) => ({
  date: "10-03-2026",
  category: "Comissão",
  description: "Venda do lote",
  amount: 500,
  ...changes,
});

test("aceita um custo completo e recusa cada campo errado", () => {
  assert.equal(expenseError(expense(), today), "");
  assert.equal(expenseError(expense({ date: "20-06-2026" }), today), "");
  for (const changes of [
    { date: "" },
    { date: "31-02-2026" },
    { date: "25-06-2026" },
    { category: "Qualquer" },
    { description: "  " },
    { description: "a".repeat(201) },
    { amount: 0 },
    { amount: -5 },
    { amount: NaN },
    { amount: "500" },
  ]) {
    assert.notEqual(expenseError(expense(changes) as never, today), "", JSON.stringify(changes));
  }
  assert.notEqual(expenseError(undefined as never, today), "");
});

test("soma por mês, por ano e por tipo", () => {
  const list = [
    expense(),
    expense({ date: "31-03-2026", amount: 250, category: "Outros" }),
    expense({ date: "01-12-2025", amount: 1000, category: "Outros" }),
  ];
  assert.equal(costsIn(list, "2026-03"), 750);
  assert.equal(costsIn(list, "2026"), 750);
  assert.equal(costsIn(list, "2026-04"), 0);
  assert.deepEqual(costsByCategory(list), [
    { category: "Outros", amount: 1250 },
    { category: "Comissão", amount: 500 },
  ]);
  assert.deepEqual(sortExpenses(list).map(({ date }) => date), ["31-03-2026", "10-03-2026", "01-12-2025"]);
});
