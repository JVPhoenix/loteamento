import assert from "node:assert/strict";
import { test } from "node:test";
import type { ClientsDataInterface } from "../types/index.ts";
import { chargeLink, chargeMessage } from "./charge.ts";
import { whatsappNumber } from "./whatsapp.ts";

const today = new Date(2026, 9, 20);
const client = (change: Partial<ClientsDataInterface> = {}) =>
  ({
    name: "MARIA da Silva", phone: "(86) 90000-0000", contractNumber: "202309-0001", lote: "Quadra 7 - Lote 2",
    phase: 2, price: 20000, entrance: 2000, plan: 20, startDate: "10-06-2026", paymentList: ["10-07-2026"],
    standard: true, status: true, receipts: [], rules: null, ...change,
  }) as unknown as ClientsDataInterface;

test("mensagem de cobrança, sem multa nem juros", () => {
  assert.equal(
    chargeMessage(client(), today),
    `Olá, Maria! Aqui é do Loteamento R. Martins.

Consta em aberto no seu contrato 202309-0001 (Quadra 7 - Lote 2, 2ª etapa):

*3 parcelas em atraso*, a mais antiga vencida em 10/08/2026
*Total:* R$ 3.000,00

Se você já pagou, por favor envie o comprovante por aqui. Se precisar, fale com a gente para combinar o pagamento.`,
  );
});

test("uma parcela só", () => {
  const one = client({ paymentList: ["10-07-2026", "10-08-2026", "10-09-2026"] });
  assert.match(chargeMessage(one, today), /\*1 parcela em atraso\*, vencida em 10\/10\/2026\n\*Total:\* R\$ 1\.000,00/);
});

test("o link vai para o telefone do cliente", () => {
  assert.ok(chargeLink(client(), today).startsWith("https://wa.me/5586900000000?text=Ol%C3%A1%2C%20Maria"));
});

test("não cobra quem está em dia, desistiu, cobriu com crédito ou tem telefone incompleto", () => {
  assert.equal(chargeLink(client({ startDate: "10-10-2026" }), today), "");
  assert.equal(chargeLink(client({ status: false }), today), "");
  assert.equal(chargeLink(client({ rules: { balance: -3000 } }), today), "");
  assert.equal(chargeLink(client({ phone: "sem telefone" }), today), "");
});

test("telefone escrito de vários jeitos", () => {
  for (const phone of ["(86) 90000-0000", "(86) 9 0000-0000", "(86) 9 0000‑0000", "(86) 9 0000-0000. Telefone: (11) 9 1111-1111."])
    assert.equal(whatsappNumber(phone), "5586900000000");
  assert.equal(whatsappNumber("+595 900 000 000."), "595900000000");
  assert.equal(whatsappNumber("+55 (86) 90000-0000"), "5586900000000");
  for (const phone of ["", "90000-0000", "não tem"]) assert.equal(whatsappNumber(phone), "");
});
