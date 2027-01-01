import type { ClientsDataInterface } from "@/types";
import { describeRules, isPaidOff, overdueInstallments } from "./contract.ts";

export type ClientStatus = "desistente" | "especial" | "quitado" | "atrasado" | "regular";

type StatusData = Pick<
  ClientsDataInterface,
  "status" | "standard" | "rules" | "plan" | "paymentList" | "price" | "startDate" | "entrance"
>;

export function clientStatus(client: StatusData, today = new Date()): ClientStatus {
  if (!client.status) return "desistente";
  // Contrato especial só tem a situação calculada quando as regras dele estão preenchidas
  if (!client.standard && !describeRules(client.rules).length) return "especial";
  if (isPaidOff(client)) return "quitado";
  return overdueInstallments(client, today) ? "atrasado" : "regular";
}

export const statusLabels: Record<ClientStatus, string> = {
  desistente: "Desistente",
  especial: "Contrato especial",
  quitado: "Quitado",
  atrasado: "Atrasado",
  regular: "Em dia",
};

// Contrato ou recibo que já está guardado em arquivo. "" se não houver.
export const digitalFile = (link?: string | null) => (link && /^https?:\/\//.test(link) ? link : "");

// Para buscar sem se importar com acentos, maiúsculas e pontuação
export const searchable = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .toLowerCase()
    .trim();

const time = (date: string) => new Date(date.split("-").reverse().join("-")).getTime();

// Datas "dd-mm-aaaa" em ordem. Sem pagamentos, a lista salva é [""].
export const sortPayments = (paymentList: string[]) =>
  paymentList.filter(Boolean).sort((a, b) => time(a) - time(b));
export const paymentListToSave = (paymentList: string[]) =>
  paymentList.some(Boolean) ? sortPayments(paymentList) : [""];
