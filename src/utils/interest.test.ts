import assert from "node:assert/strict";
import { test } from "node:test";
import { interestLink, interestMessage } from "./interest.ts";

const lote = { label: "Quadra 7 - Lote 24", size: "300m²", price: 24000, phase: 2 };

test("mensagem de um lote", () => {
  assert.equal(
    interestMessage([lote], [12, 48]),
    `Olá! Tenho interesse neste lote da 2ª etapa:

*Quadra 7 - Lote 24* (300m²)

*À vista:* R$ 24.000,00
*A prazo:* entrada de R$ 2.400,00 e mais
12x de R$ 2.000,00
48x de R$ 500,00

As parcelas têm reajuste de 5% ao ano, a partir do segundo ano.`,
  );
});

test("mensagem de vários lotes traz cada preço e o total", () => {
  const message = interestMessage([lote, { ...lote, label: "Quadra 8 - Lote 1", size: "VARIAVEL", price: 12000 }], [12]);
  assert.match(message, /nestes lotes/);
  assert.match(message, /\*Quadra 8 - Lote 1\* \(tamanho variável\): R\$ 12\.000,00/);
  assert.match(message, /\*Total à vista:\* R\$ 36\.000,00/);
});

test("o link leva a mensagem inteira", () => {
  const url = new URL(interestLink([lote], [12]));
  assert.equal(url.searchParams.get("text"), interestMessage([lote], [12]));
});
