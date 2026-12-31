import { cleanRules, isValidRules, type ContractRules } from "./contract.ts";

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

const isText = (value: unknown): value is string => typeof value === "string" && value.trim() !== "";
const isAmount = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value > 0;
const matches = (value: unknown, format: RegExp) => typeof value === "string" && format.test(value);
const DATE = /^\d{2}-\d{2}-\d{4}$/;

// Usada na tela, para mostrar o erro no campo, e no servidor, para recusar a venda
export function saleErrors({ loteIds, client }: Sale): SaleErrors {
  const errors: SaleErrors = {};
  if (!Array.isArray(loteIds) || !loteIds.length || !loteIds.every(isText)) errors.loteIds = "Escolha pelo menos um lote";
  if (!isText(client?.name)) errors.name = "Informe o nome";
  if (!matches(client?.cpf, /^\d{3}\.\d{3}\.\d{3}-\d{2}$/)) errors.cpf = "CPF incompleto";
  if (!matches(client?.birth, DATE)) errors.birth = "Informe a data de nascimento";
  if (!matches(client?.phone, /^\(\d{2}\) \d{4,5}-\d{4}$/)) errors.phone = "Telefone incompleto";
  if (!isText(client?.address)) errors.address = "Informe o endereço";
  if (!matches(client?.contractNumber, /^\d{6}-\d{4}$/)) errors.contractNumber = "O número tem 10 dígitos";
  if (!Number.isInteger(client?.plan) || client.plan < 0 || client.plan > 120) errors.plan = "Escolha o plano";
  if (!matches(client?.startDate, DATE)) errors.startDate = "Informe a data";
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
