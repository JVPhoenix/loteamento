import assert from "node:assert/strict";
import { test } from "node:test";
import { maskContractNumber, maskCpf, maskPhone, nextContractNumber, saleBody, saleErrors, type Sale } from "./sale.ts";

const sale = (client = {}, loteIds: string[] = ["a"]): Sale => ({
  loteIds,
  client: {
    name: "Cliente Teste",
    cpf: "000.000.000-00",
    birth: "01-01-1990",
    phone: "(00) 00000-0000",
    address: "Rua de Teste",
    contractNumber: "999999-0001",
    plan: 60,
    startDate: "30-12-2026",
    digitalContract: "",
    obs: null,
    rules: null,
    standard: true,
    ...client,
  },
});

test("máscaras", () => {
  assert.equal(maskCpf("12345678901999"), "123.456.789-01");
  assert.equal(maskPhone("86999998888"), "(86) 99999-8888");
  assert.equal(maskPhone("8633334444"), "(86) 3333-4444");
  assert.equal(maskContractNumber("2022080092"), "202208-0092");
});

test("venda completa não tem erros", () => {
  assert.deepEqual(saleErrors(sale()), {});
  assert.deepEqual(saleErrors(sale({ plan: 0, price: 100.5, digitalContract: "https://a.com/x" })), {});
});

test("vencimento no dia 31 é aceito em mês curto", () => {
  assert.deepEqual(saleErrors(sale({ startDate: "31-02-2026" })), {});
});

test("aponta cada campo errado", () => {
  const bad: [object, string][] = [
    [{ name: " " }, "name"],
    [{ cpf: "123" }, "cpf"],
    [{ birth: "1990-01-01" }, "birth"],
    [{ birth: "31-02-1990" }, "birth"],
    [{ birth: "01-01-0199" }, "birth"],
    [{ birth: "01-01-2999" }, "birth"],
    [{ startDate: "10-13-2026" }, "startDate"],
    [{ startDate: "10-10-0026" }, "startDate"],
    [{ phone: "(00) 0000" }, "phone"],
    [{ address: undefined }, "address"],
    [{ contractNumber: "123" }, "contractNumber"],
    [{ plan: 1.5 }, "plan"],
    [{ plan: NaN }, "plan"],
    [{ startDate: "" }, "startDate"],
    [{ price: 0 }, "price"],
    [{ entrance: 0 }, "entrance"],
    [{ digitalContract: "javascript:alert(1)" }, "digitalContract"],
    [{ rules: { interval: 0 } }, "rules"],
  ];
  for (const [client, field] of bad) assert.deepEqual(Object.keys(saleErrors(sale(client))), [field]);
  assert.deepEqual(Object.keys(saleErrors(sale({}, []))), ["loteIds"]);
  assert.ok(saleErrors({} as Sale).name);
});

test("envia só o que a API conhece", () => {
  const { client } = saleBody(sale({ status: false, id: "x", obs: "  ", rules: {}, entrance: 500 }));
  assert.ok(!("status" in client) && !("id" in client));
  assert.equal(client.obs, null);
  assert.equal(client.rules, null);
  assert.equal(client.standard, true);
  assert.equal(client.entrance, 500);
  assert.equal(saleBody(sale({ plan: 0, entrance: 500 })).client.entrance, null);
  assert.equal(saleBody(sale({ rules: { interval: 6 } })).client.standard, false);
});

test("próximo número de contrato de cada etapa", () => {
  const used = ["202208-0091", "202208-0092", "202309-0001.2", "202309-0059", "202309-0007", "202309-9999", "202409-0029", "000000-0000"];
  assert.equal(nextContractNumber(1, used), "202208-0093");
  assert.equal(nextContractNumber(2, used), "202309-0060");
  assert.equal(nextContractNumber(2, []), "202309-0001");
});
