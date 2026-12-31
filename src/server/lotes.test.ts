import assert from "node:assert/strict";
import { test } from "node:test";
import { joinStreets, parseLoteLabels } from "./lotes.ts";

const labels = (block: number, ...lotes: number[]) => lotes.map((lote) => `Quadra ${block} - Lote ${lote}`);

test("lê os lotes em todos os formatos usados nos contratos", () => {
  assert.deepEqual(parseLoteLabels("Quadra 1 - Lote 9"), labels(1, 9));
  assert.deepEqual(parseLoteLabels("Quadra 3 - Lotes 1"), labels(3, 1));
  assert.deepEqual(parseLoteLabels("Quadra 2 - Lote 11 e 12"), labels(2, 11, 12));
  assert.deepEqual(parseLoteLabels("Quadra 3 - Lotes 8, 9, 10"), labels(3, 8, 9, 10));
  assert.deepEqual(parseLoteLabels("Quadra 2 - Lotes 1 ao 4"), labels(2, 1, 2, 3, 4));
  assert.deepEqual(parseLoteLabels("Quadra 6 - Metade do Lote 13 e os Lotes 14 e 15"), labels(6, 13, 14, 15));
  assert.deepEqual(parseLoteLabels("Quadra 5 - Lote 7, Quadra 11 - Lote 1"), [...labels(5, 7), ...labels(11, 1)]);
  assert.deepEqual(parseLoteLabels("Sem lote"), []);
});

test("rua do contrato vem dos lotes vendidos", () => {
  assert.equal(joinStreets(["Rua 1"]), "Rua 1");
  assert.equal(joinStreets(["Rua 1", "Rua 1"]), "Rua 1");
  assert.equal(joinStreets(["Rua 1", "Rua 2", "Avenida 1"]), "Rua 1, Rua 2 e Avenida 1");
  assert.equal(joinStreets(["Rua 1", null]), null);
  assert.equal(joinStreets([]), null);
});
