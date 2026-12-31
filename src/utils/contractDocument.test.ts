import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { PDFDocument } from "pdf-lib";
import {
  cleanDetails,
  isValidDetails,
  groupLotes,
  paymentTerms,
  totalArea,
  unitText,
  type ContractClient,
  type ContractForm,
  type ContractTemplate,
} from "./contractDocument.ts";
import { createContractPdf } from "./contractPdf.ts";
import { moneyInWords, numberInWords } from "./inWords.ts";

const client: ContractClient = {
  name: "Cliente Teste", cpf: "000.000.000-00", birth: "01-02-1990", address: "Rua A, 1", phone: "(86) 90000-0000",
  contractNumber: "202309-0001", phase: 2, lote: "Quadra 7 - Lote 2", dimension: "10m² x 30m² - 300m²",
  price: 22000, plan: 36, startDate: "10-08-2026", paymentList: [""], rules: null,
};

const plain = (text: string) => text.replaceAll("**", "");

test("valores por extenso", () => {
  const cases: [number, string][] = [
    [75900, "setenta e cinco mil e novecentos reais"],
    [24200, "vinte e quatro mil e duzentos reais"],
    [6900, "seis mil e novecentos reais"],
    [1, "um real"],
    [1000, "mil reais"],
    [1100, "mil e cem reais"],
    [1001, "mil e um reais"],
    [2350, "dois mil trezentos e cinquenta reais"],
    [21121, "vinte e um mil cento e vinte e um reais"],
    [100000, "cem mil reais"],
    [833.33, "oitocentos e trinta e três reais e trinta e três centavos"],
    [0.01, "um centavo"],
    [1000000, "um milhão de reais"],
    [1200000, "um milhão e duzentos mil reais"],
    [0.1 + 0.2, "trinta centavos"],
  ];
  for (const [value, words] of cases) assert.equal(moneyInWords(value), words);
  assert.equal(numberInWords(16), "dezesseis");
});

test("lotes agrupados por quadra", () => {
  const of = (label: string) => groupLotes(label).map(({ block, lotes }) => `${block}: ${lotes}`);
  assert.deepEqual(of("Quadra 7 - Lote 2"), ["07: 02"]);
  assert.deepEqual(of("Quadra 11 - Lote 1, Quadra 11 - Lote 2, Quadra 11 - Lote 3"), ["11: 01, 02 e 03"]);
  assert.deepEqual(of("Quadra 6 - Lote 5, Quadra 8 - Lote 7"), ["06: 05", "08: 07"]);
  assert.deepEqual(of("Quadra 2 - Lotes 1 ao 9"), ["02: 01 ao 09"]);
  assert.deepEqual(of("Quadra 6 - Metade do Lote 13 e o Lote 12"), ["06: Metade do Lote 13 e o Lote 12"]);
});

test("endereço e unidades do quadro resumo", () => {
  const form = { street: "Rua Projetada 4" } as ContractForm;
  const { address, unit } = unitText({ ...client, lote: "Quadra 11 - Lote 1, Quadra 11 - Lote 2" }, form);
  assert.equal(address, "RUA PROJETADA 4, S/N, Q11-L01 E L02, BAIRRO NOVENTA, COCAL – PI.");
  assert.equal(plain(unit), "01 e 02 da QUADRA 11");
});

test("área total, vazia quando falta a de algum lote", () => {
  assert.equal(totalArea("10m² x 30m² - 300m²", "Quadra 7 - Lote 2"), "300");
  assert.equal(totalArea("10m² x 30m² - 300m², 9x30 270m²", "Quadra 7 - Lote 1, Quadra 7 - Lote 2"), "570");
  assert.equal(totalArea("VARIAVEL - 1020,2 m²", "Quadra 1 - Lotes 3 e 4"), "1.020,2");
  assert.equal(totalArea("VARIAVEL - 213,25, 10m x 20m - 200m²", "Quadra 7 - Lote 1, Quadra 7 - Lote 2"), "");
  assert.equal(totalArea("VARIAVEL", "Quadra 7 - Lote 1"), "");
});

test("a prazo: igual a um contrato já feito à mão", () => {
  const { total, items } = paymentTerms(client, "com vencimento em 14/08/2026");
  assert.equal(total, "R$ 24.200,00 (vinte e quatro mil e duzentos reais)");
  assert.match(plain(items[0]), /^R\$ 2\.200,00 \(dois mil e duzentos reais\) de entrada com vencimento em 14\/08\/2026, cuja/);
  assert.equal(
    plain(items[1]),
    "SALDO DEVEDOR: R$ 22.000,00 (vinte e dois mil reais) sendo estes divididos em 36x de R$ 611,11 com 12 parcelas ao ano, onde cada parcela será nos dias 10 de cada mês, a partir de 10 de setembro de 2026.",
  );
  assert.equal(items.length, 2);
});

test("à vista: parcela única com o preço sem os 10%", () => {
  const { total, items } = paymentTerms({ ...client, plan: 0, price: 20000 }, "com vencimento em 18/09/2026");
  assert.equal(total, "R$ 20.000,00 (vinte mil reais)");
  assert.equal(items.length, 1);
  assert.match(plain(items[0]), /^R\$ 20\.000,00 \(vinte mil reais\) em parcela única, com vencimento em 18\/09\/2026, cuja/);
});

test("entrada diferente e regras próprias", () => {
  const special = {
    ...client,
    entrance: 5000,
    rules: { interval: 6, noReadjust: true, surcharges: [{ amount: 100, from: 1, to: 12 }] },
  };
  const { total, items } = paymentTerms(special, "à vista");
  assert.match(total, /^R\$ 24\.200,00/);
  assert.match(plain(items[1]), /R\$ 19\.200,00 .* com 2 parcelas ao ano/);
  assert.match(items[2], /Sem reajuste anual; Adicional de R\$\s100,00 da parcela 1 até a 12\.$/);
});

test("PDF: quadro resumo mais as páginas do Word, com um ou dois compradores", async () => {
  const base = await PDFDocument.create();
  for (let page = 0; page < 5; page++) base.addPage([595.32, 842.04]).drawText("x", { x: 10, y: 10 });
  const template: ContractTemplate = {
    seller: { name: "Vendedor", description: "**Vendedor**, brasileiro" },
    witnesses: [{ name: "Um", cpf: "0" }, { name: "Dois", cpf: "0" }],
    readjust: [{ label: "1)", text: "Texto do reajuste. ".repeat(60) }, { label: "2)", text: "Outro. ".repeat(60) }],
    acceptance: [{ text: "Aceite. ".repeat(80) }],
    pages: Buffer.from(await base.save()).toString("base64"),
    signature: { date: 400, buyer: 500 },
  };
  const font = (name: string) => readFileSync(new URL(`../../public/contrato/${name}.ttf`, import.meta.url));
  const fonts = { regular: font("arimo"), bold: font("arimo-bold"), serif: font("tinos") };
  const form = {
    date: "2026-08-07", street: "", area: "", nationality: "brasileiro(a)", job: "", document: "",
    entranceTerms: "", secondName: "", secondDetails: "",
  };
  for (const secondName of ["", "Segundo Comprador"]) {
    const pdf = await PDFDocument.load(await createContractPdf(template, client, { ...form, secondName }, fonts));
    assert.equal(pdf.getPageCount(), 2 + 4);
    assert.equal(pdf.getTitle(), "Contrato 202309-0001");
  }
});

test("dados do contrato salvos no cadastro", () => {
  assert.ok(isValidDetails({ job: "autônomo", street: null }));
  for (const wrong of [null, "x", [], { cpf: "1" }, { job: 1 }, { job: "a".repeat(601) }]) {
    assert.equal(isValidDetails(wrong), false);
  }
  assert.deepEqual(cleanDetails({ job: " autônomo ", street: "  " }), {
    nationality: null, job: "autônomo", document: null, street: null, secondName: null, secondDetails: null,
  });
});
