import { cleanRules, isValidRules, type ContractRules } from "./contract.ts";
import { isRealDate, parseDate } from "./payment.ts";

// Dados de uma venda. Etapa, lote e dimensão são preenchidos pela API a partir dos lotes escolhidos.
export interface SaleClient {
  name: string;
  cpf: string;
  birth: string; // dd-mm-aaaa
  phone: string;
  address: string;
  contractNumber: string;
  plan: number; // 0 = à vista
  startDate: string; // data-base do contrato, dd-mm-aaaa
  price?: number; // sem valor: soma da tabela
  entrance?: number | null; // sem valor: 10% padrão
  digitalContract: string;
  obs: string | null;
  rules: ContractRules | null;
  standard: boolean;
}

export interface Sale {
  loteIds: string[];
  client: SaleClient;
}

export type SaleErrors = Partial<Record<keyof SaleClient | "loteIds", string>>;

const digits = (value: string, max: number) => value.replace(/\D/g, "").substring(0, max);

export const maskCpf = (value: string) =>
  digits(value, 11)
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d{1,2})$/, "$1-$2");

export const maskPhone = (value: string) =>
  digits(value, 11)
    .replace(/(^\d{2})(\d)/, "($1) $2")
    .replace(/(\d{4,5})(\d{4}$)/, "$1-$2");

export const maskContractNumber = (value: string) => digits(value, 10).replace(/(^\d{6})(\d)/, "$1-$2");

// Ano e mês de lançamento de cada etapa, que abrem o número do contrato
const contractPrefix = { 1: "202208", 2: "202309" };
const PLACEHOLDER = 9999; // número provisório, fora da sequência

// O maior número da etapa mais um. Conta também os contratos encerrados.
export function nextContractNumber(phase: 1 | 2, used: string[]): string {
  const prefix = contractPrefix[phase];
  const numbers = used
    .filter((number) => number.startsWith(`${prefix}-`))
    .map((number) => parseInt(number.slice(prefix.length + 1), 10)) // "0001.2" conta como 1
    .filter((number) => number < PLACEHOLDER);
  return `${prefix}-${String(Math.max(0, ...numbers) + 1).padStart(4, "0")}`;
}

const isText = (value: unknown): value is string => typeof value === "string" && value.trim() !== "";
const isAmount = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value > 0;
const matches = (value: unknown, format: RegExp) => typeof value === "string" && format.test(value);
// O nascimento é a primeira senha do cliente, então uma data errada impede o acesso dele
const isBirth = (date: unknown) => isRealDate(date, 1900) && parseDate(date) < new Date();
// O dia pode não existir no mês, como 31-02: ele guarda o dia de vencimento
const isStartDate = (date: unknown) => matches(date, /^(0[1-9]|[12]\d|3[01])-(0[1-9]|1[0-2])-20\d{2}$/);

// Usada na tela, para mostrar o erro no campo, e no servidor, para recusar a venda
export function saleErrors({ loteIds, client }: Sale): SaleErrors {
  const errors: SaleErrors = {};
  if (!Array.isArray(loteIds) || !loteIds.length || !loteIds.every(isText)) errors.loteIds = "Escolha pelo menos um lote";
  if (!isText(client?.name)) errors.name = "Informe o nome";
  if (!matches(client?.cpf, /^\d{3}\.\d{3}\.\d{3}-\d{2}$/)) errors.cpf = "CPF incompleto";
  if (!isBirth(client?.birth)) errors.birth = "Informe uma data de nascimento válida";
  if (!matches(client?.phone, /^\(\d{2}\) \d{4,5}-\d{4}$/)) errors.phone = "Telefone incompleto";
  if (!isText(client?.address)) errors.address = "Informe o endereço";
  if (!matches(client?.contractNumber, /^\d{6}-\d{4}$/)) errors.contractNumber = "O número tem 10 dígitos";
  if (!Number.isInteger(client?.plan) || client.plan < 0 || client.plan > 120) errors.plan = "Escolha o plano";
  if (!isStartDate(client?.startDate)) errors.startDate = "Informe uma data válida";
  if (client?.price !== undefined && !isAmount(client.price)) errors.price = "Informe o valor do lote";
  if (client?.entrance != null && !isAmount(client.entrance)) errors.entrance = "Informe o valor da entrada";
  if (client?.digitalContract && !matches(client.digitalContract, /^https?:\/\/\S+$/))
    errors.digitalContract = "O link precisa começar com https://";
  if (client?.obs != null && typeof client.obs !== "string") errors.obs = "Observação inválida";
  if (client?.rules != null && !isValidRules(client.rules)) errors.rules = "Há uma regra incompleta ou inválida";
  return errors;
}

// Só os campos conhecidos seguem para a API
export function saleBody({ loteIds, client }: Sale): Sale {
  const { name, cpf, birth, phone, address, contractNumber, plan, startDate, price, digitalContract, obs } = client;
  const rules = client.rules ? cleanRules(client.rules) : null;
  return {
    loteIds,
    client: {
      name: name.trim(),
      cpf,
      birth,
      phone,
      address: address.trim(),
      contractNumber,
      plan,
      startDate,
      price,
      entrance: plan > 0 ? client.entrance ?? null : null,
      digitalContract: digitalContract ?? "",
      obs: obs?.trim() || null,
      rules,
      standard: client.standard !== false && !rules,
    },
  };
}
