import { isRealDate, parseDate } from "./payment.ts";

// Dados do cliente que podem ser mudados depois da venda. Valor, plano e parcelas não entram aqui.
export const saleFields = ["name", "cpf", "birth", "phone", "address", "digitalContract"] as const; // pedidos já na venda
export const personFields = [...saleFields, "digitalSettlement"] as const;
export const personDetails = ["nationality", "job", "document", "secondName", "secondDetails"] as const;
type PersonField = (typeof personFields)[number];
export type PersonKey = PersonField | (typeof personDetails)[number];
export type PersonChange = Partial<Record<PersonKey, string>>; // só o que mudou

// Valem só para o contrato em que estão. Os outros são da pessoa, e podem ir para todos os contratos dela.
export const contractOnlyFields: PersonKey[] = ["digitalContract", "digitalSettlement", "secondName", "secondDetails"];

const isText = (value: unknown) => typeof value === "string" && value.trim() !== "" && value.length <= 300;
const matches = (value: unknown, format: RegExp) => typeof value === "string" && format.test(value);
const linkCheck = (value: unknown) =>
  !value || matches(value, /^https?:\/\/\S+$/) ? "" : "O link precisa começar com https://";

// Cada uma devolve "" quando o valor serve, ou a mensagem para mostrar
export const personChecks: Record<PersonField, (value: unknown) => string> = {
  name: (value) => (isText(value) ? "" : "Informe o nome"),
  cpf: (value) => (matches(value, /^\d{3}\.\d{3}\.\d{3}-\d{2}$/) ? "" : "CPF incompleto"),
  // O nascimento é a primeira senha do cliente, então uma data errada impede o acesso dele
  birth: (value) =>
    isRealDate(value, 1900) && parseDate(value) < new Date() ? "" : "Informe uma data de nascimento válida",
  phone: (value) => (matches(value, /^\(\d{2}\) \d{4,5}-\d{4}$/) ? "" : "Telefone incompleto"),
  address: (value) => (isText(value) ? "" : "Informe o endereço"),
  digitalContract: linkCheck,
  digitalSettlement: linkCheck,
};

export type PersonErrors = Partial<Record<PersonKey, string>>;

// Confere só os campos enviados, para um dado antigo incompleto não impedir a correção dos outros
export function personErrors(change: PersonChange): PersonErrors {
  const errors: PersonErrors = {};
  for (const key of personFields) {
    const error = key in change && personChecks[key](change[key]);
    if (error) errors[key] = error;
  }
  for (const key of personDetails) {
    const value: unknown = change[key];
    if (key in change && (typeof value !== "string" || value.length > 600)) errors[key] = "Use até 600 letras";
  }
  return errors;
}

// O que foi mudado na tela, sem espaços sobrando
export const personChange = (before: Required<PersonChange>, after: Required<PersonChange>): PersonChange =>
  Object.fromEntries(
    [...personFields, ...personDetails]
      .map((key) => [key, after[key].trim()] as const)
      .filter(([key, value]) => value !== before[key].trim()),
  );
