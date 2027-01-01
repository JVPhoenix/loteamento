import assert from "node:assert/strict";
import { test } from "node:test";
import { describeChange, type TrackedContract } from "./history.ts";

const contract: TrackedContract = {
  name: "Cliente Teste", cpf: "000.000.000-00", birth: "01-01-1990", phone: "(00) 00000-0000", address: "Rua A",
  digitalContract: "", paymentList: ["10-10-2026"], status: null, obs: null, rules: null, details: null, receipts: [],
};
const receipt = { date: "10-11-2026", amount: 500, fee: 10, installments: 1 };
const change = (after: Partial<TrackedContract>, before: Partial<TrackedContract> = {}) =>
  describeChange({ ...contract, ...before }, { ...contract, ...before, ...after });

test("sem mudança não há histórico", () => {
  assert.equal(change({}), null);
  assert.equal(change({ status: true, obs: "", details: { job: null } }), null);
});

test("guarda como estava e como ficou", () => {
  assert.deepEqual(change({ address: "Rua B", details: { job: "pedreiro" } }), {
    action: "Editou os dados",
    changes: [
      { field: "Endereço", before: "Rua A", after: "Rua B" },
      { field: "Profissão", before: null, after: "pedreiro" },
    ],
  });
  assert.equal(change({ obs: "x" })?.action, "Mudou a observação");
  assert.equal(change({ rules: { noReadjust: true } })?.action, "Mudou as regras");
});

test("pagamentos", () => {
  const paid = { receipts: [receipt], paymentList: ["10-10-2026", "10-11-2026"] };
  const registered = change(paid)!;
  assert.equal(registered.action, "Registrou um pagamento");
  assert.match(registered.changes[0].after!, /500,00 em 10\/11\/2026, 1 parcela, mais .*10,00 de multa/);
  assert.deepEqual(registered.changes[1], { field: "Parcelas pagas", before: null, after: "10/11/2026" });
  assert.equal(change({ receipts: [], paymentList: [""] }, paid)?.action, "Apagou um pagamento");
  assert.equal(change({ receipts: [{ ...receipt, amount: 600 }] }, paid)?.action, "Corrigiu um pagamento");
  // Duas parcelas na mesma data: só uma saiu
  const twice = change({ paymentList: ["10-10-2026"] }, { paymentList: ["10-10-2026", "10-10-2026"] })!;
  assert.deepEqual(twice, {
    action: "Corrigiu as parcelas pagas",
    changes: [{ field: "Parcelas pagas", before: "10/10/2026", after: null }],
  });
});

test("encerrar e reativar", () => {
  assert.deepEqual(change({ status: false }), { action: "Encerrou o contrato", changes: [] });
  assert.equal(change({ status: true }, { status: false })?.action, "Reativou o contrato");
});
