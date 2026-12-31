import assert from "node:assert/strict";
import { test } from "node:test";
import { addReceipt, beforeReceipt, changeReceipt, receiptOfPayments, type PaidContract } from "./receipts.ts";

const empty: PaidContract = {
  price: 36000, plan: 36, startDate: "10-01-2026", entrance: null, paymentList: [""], rules: null, receipts: [],
};
const pay = (contract: PaidContract, amount: number, date = "10-02-2026") =>
  addReceipt(contract, { date, amount, fee: 0 }, "Ana");

test("apagar qualquer recebimento deixa tudo como se ele nunca tivesse existido", () => {
  const amounts = [1300, 400, 3500, 700];
  const all = amounts.reduce((contract, amount) => pay(contract, amount), empty);
  amounts.forEach((_, index) => {
    const others = amounts.filter((_, i) => i !== index).reduce((contract, amount) => pay(contract, amount), empty);
    assert.deepEqual(changeReceipt(all, index), others);
  });
});

test("corrigir valor e data de um recebimento refaz os seguintes", () => {
  const wrong = pay(pay(empty, 100), 1000, "10-03-2026");
  const right = pay(pay(empty, 1000, "09-02-2026"), 1000, "10-03-2026");
  assert.deepEqual(changeReceipt(wrong, 0, { date: "09-02-2026", amount: 1000, fee: 0 }), right);
  assert.deepEqual(beforeReceipt(right, 0), empty);
});

test("sem as parcelas na lista, não mexe em nada", () => {
  assert.equal(changeReceipt({ ...pay(empty, 1000), paymentList: [""] }, 0), null);
});

test("cada parcela sabe de qual recebimento veio, mesmo com datas iguais", () => {
  const receipt = (date: string, installments: number) => ({
    date, installments, amount: 1, fee: 0, balanceChange: 0, registeredBy: "Ana",
  });
  const day = "30-12-2026";
  assert.deepEqual(receiptOfPayments([day, day], [receipt(day, 1)]), [undefined, 0]);
  assert.deepEqual(receiptOfPayments([day, day], [receipt(day, 1), receipt(day, 1)]), [0, 1]);
  assert.deepEqual(receiptOfPayments(["01-01-2026", day, day, day], [receipt(day, 0), receipt(day, 2)]), [
    undefined, undefined, 1, 1,
  ]);
});
