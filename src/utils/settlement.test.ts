import assert from "node:assert/strict";
import { test } from "node:test";
import { type ContractClient, settlementText } from "./contractDocument.ts";

const signer = { name: "FULANO DE TESTE", description: "brasileiro, como gerente e procurador" };
const client = (change: Partial<ContractClient> = {}) =>
  ({
    name: "Maria da Silva", cpf: "000.000.000-00", birth: "01-02-1990", address: "Rua A, 1, COCAL / PI.",
    contractNumber: "202208-0001", phase: 1, lote: "Quadra 5 - Lote 14", ...change,
  }) as ContractClient;
const form = { date: "2026-12-30", nationality: "brasileira", job: "professora", document: "RG 1 SSP/PI" };
const plain = (...args: Parameters<typeof settlementText>) => settlementText(...args).replace(/\*\*|~~/g, "");

test("recibo de quitação com o texto do modelo", () => {
  assert.equal(
    plain(signer, client(), form),
    "Eu, FULANO DE TESTE, brasileiro, como gerente e procurador, ATESTO QUE o imóvel objeto do presente no " +
      "CONTRATO Nº: 202208-0001, UNIDADE(S) 14 da QUADRA 05, conforme memorial descritivo, presentes na 1ª fase do " +
      "Loteamento R. Martins, ENCONTRA-SE QUITADO, tendo como comprador(a) MARIA DA SILVA, nascida em 01/02/1990, " +
      "brasileira, professora, portadora do RG: 1 SSP/PI e CPF/MF 000.000.000-00, residente e domiciliada à Rua A, 1, COCAL / PI.",
  );
});

test("2ª fase, vários lotes, dois compradores e dados em branco", () => {
  const text = plain(
    signer,
    client({
      phase: 2, lote: "Quadra 1 - Lote 2, Quadra 1 - Lote 3",
      details: { secondName: "João Souza", secondDetails: "CPF 1, mesma casa." },
    }),
    { date: "", nationality: "", job: "", document: "" },
  );
  assert.match(text, /UNIDADE\(S\) 02 e 03 da QUADRA 01, .* na 2ª fase/);
  assert.match(text, /nascido\(a\) em 01\/02\/1990, _+, _+, portador\(a\) do CPF\/MF .* domiciliado\(a\) à/);
  assert.match(text, /COCAL \/ PI; e JOÃO SOUZA, CPF 1, mesma casa\.$/);
});
