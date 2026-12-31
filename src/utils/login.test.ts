import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeLogin, passwordError } from "./login.ts";
import { paymentError } from "./payment.ts";

test("o CPF vale com ou sem pontuação, e o usuário sem diferença de maiúsculas", () => {
  assert.equal(normalizeLogin(" 111.222.333-44 "), "11122233344");
  assert.equal(normalizeLogin("11122233344"), "11122233344");
  assert.equal(normalizeLogin(" Maria.Silva "), "maria.silva");
});

test("recusa senha curta, só com números ou igual ao login", () => {
  assert.ok(passwordError("abc123", "maria"));
  assert.ok(passwordError("05081990", "maria"));
  assert.ok(passwordError("maria.silva", "Maria.Silva"));
  assert.ok(passwordError(undefined, "maria"));
  assert.equal(passwordError("casa1234", "maria"), "");
});

test("recusa pagamento sem valor, com data inexistente ou no futuro", () => {
  const today = new Date(2026, 1, 10);
  const payment = { date: "10-02-2026", amount: 100, fee: 0 };
  assert.equal(paymentError(payment, today), "");
  assert.ok(paymentError({ ...payment, amount: 0 }, today));
  assert.ok(paymentError({ ...payment, amount: NaN }, today));
  assert.ok(paymentError({ ...payment, fee: -1 }, today));
  assert.ok(paymentError({ ...payment, date: "31-02-2026" }, today));
  assert.ok(paymentError({ ...payment, date: "15-02-2026" }, today));
});
