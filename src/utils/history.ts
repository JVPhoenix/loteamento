import type { ClientsDataInterface, ContractDetails } from "../types/index.ts";
import { describeRules, type ContractRules } from "./contract.ts";

export interface HistoryChange {
  field: string;
  before: string | null;
  after: string | null;
}

export interface HistoryEntry {
  id: string;
  at: string;
  by: string;
  action: string;
  changes: HistoryChange[];
}

type Receipt = Pick<ClientsDataInterface["receipts"][number], "date" | "amount" | "fee" | "installments">;
export interface TrackedContract
  extends Pick<
    ClientsDataInterface,
    "name" | "cpf" | "birth" | "phone" | "address" | "digitalContract" | "paymentList"
  > {
  status: boolean | null;
  digitalSettlement?: string | null;
  obs?: string | null;
  rules?: ContractRules | null;
  details?: ContractDetails | null;
  receipts: Receipt[];
}

const money = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const day = (date: string) => date.replaceAll("-", "/");
const receiptText = ({ date, amount, fee, installments }: Receipt) =>
  `${money(amount)} em ${day(date)}, ${installments} ${installments === 1 ? "parcela" : "parcelas"}` +
  (fee > 0 ? `, mais ${money(fee)} de multa` : "");

const single: [string, (contract: TrackedContract) => string | null | undefined][] = [
  ["Nome", ({ name }) => name],
  ["CPF", ({ cpf }) => cpf],
  ["Nascimento", ({ birth }) => day(birth)],
  ["Telefone", ({ phone }) => phone],
  ["Endereço", ({ address }) => address],
  ["Contrato digital", ({ digitalContract }) => digitalContract],
  ["Recibo de quitação digital", ({ digitalSettlement }) => digitalSettlement],
  ["Nacionalidade", ({ details }) => details?.nationality],
  ["Profissão", ({ details }) => details?.job],
  ["Documento", ({ details }) => details?.document],
  ["Rua do lote", ({ details }) => details?.street],
  ["2º comprador", ({ details }) => details?.secondName],
  ["Dados do 2º comprador", ({ details }) => details?.secondDetails],
  ["Observação", ({ obs }) => obs],
  ["Regras", ({ rules }) => describeRules(rules).join("; ")],
];

// O que está em "list" e não está em "other", contando as repetidas
function missingFrom(list: string[], other: string[]) {
  const rest = [...other];
  return list.filter((item) => {
    const position = rest.indexOf(item);
    if (position >= 0) rest.splice(position, 1);
    return position < 0;
  });
}

const listChange = (field: string, before: string[], after: string[]): HistoryChange[] => {
  const [removed, added] = [missingFrom(before, after), missingFrom(after, before)];
  if (!removed.length && !added.length) return [];
  return [{ field, before: removed.join("; ") || null, after: added.join("; ") || null }];
};

// O que mudou no contrato, para o histórico. null se nada mudou.
export function describeChange(before: TrackedContract, after: TrackedContract) {
  const fields = single.flatMap(([field, read]) => {
    const [old, now] = [read(before) || null, read(after) || null];
    return old === now ? [] : [{ field, before: old, after: now }];
  });
  const receipts = listChange("Recebimentos", before.receipts.map(receiptText), after.receipts.map(receiptText));
  const payments = listChange(
    "Parcelas pagas",
    before.paymentList.filter(Boolean).map(day),
    after.paymentList.filter(Boolean).map(day),
  );
  const changes = [...fields, ...receipts, ...payments];

  // Status vazio é de cadastros antigos e vale como ativo
  const [wasActive, isActive] = [before.status !== false, after.status !== false];
  const received = after.receipts.length - before.receipts.length;
  const only = (field: string) => fields.length === 1 && fields[0].field === field;
  const action =
    wasActive !== isActive
      ? isActive
        ? "Reativou o contrato"
        : "Encerrou o contrato"
      : received > 0
      ? "Registrou um pagamento"
      : received < 0
      ? "Apagou um pagamento"
      : receipts.length
      ? "Corrigiu um pagamento"
      : payments.length
      ? "Corrigiu as parcelas pagas"
      : only("Observação")
      ? "Mudou a observação"
      : only("Regras")
      ? "Mudou as regras"
      : "Editou os dados";
  return changes.length || wasActive !== isActive ? { action, changes } : null;
}
