import assert from "node:assert/strict";
import { test } from "node:test";
import { personChange, personErrors, type PersonChange } from "./person.ts";

const form: Required<PersonChange> = {
  name: "Cliente Teste", cpf: "000.000.000-00", birth: "01-01-1990", phone: "(00) 0000", address: "Rua A",
  digitalContract: "", digitalSettlement: "", nationality: "", job: "", document: "", secondName: "", secondDetails: "",
};

test("só o que mudou é enviado, sem espaços sobrando", () => {
  assert.deepEqual(personChange(form, { ...form, name: "Cliente Teste  " }), {});
  assert.deepEqual(personChange(form, { ...form, address: " Rua B ", job: "pedreiro" }), { address: "Rua B", job: "pedreiro" });
});

test("um telefone antigo incompleto não impede mudar o resto", () => {
  assert.deepEqual(personErrors({ address: "Rua B" }), {});
  assert.deepEqual(Object.keys(personErrors({ phone: "(00) 0000" })), ["phone"]);
});

test("recusa campos inválidos", () => {
  const bad: PersonChange[] = [
    { name: " " }, { cpf: "1" }, { birth: "31-02-1990" }, { address: "" }, { digitalContract: "javascript:x" },
    { secondDetails: "a".repeat(601) }, { name: "a".repeat(301) },
  ];
  for (const change of bad) assert.deepEqual(Object.keys(personErrors(change)), Object.keys(change));
  assert.deepEqual(personErrors({ digitalContract: "", document: "" }), {});
});
