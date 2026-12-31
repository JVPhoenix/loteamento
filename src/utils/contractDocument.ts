import type { ClientsDataInterface, ContractDetails } from "../types/index.ts";
import { describeRules, financedPrice, installmentDueDate, installmentValue } from "./contract.ts";
import { moneyInWords } from "./inWords.ts";

export interface ContractBlock {
  label?: string; // "1)", "1.1)"
  text: string; // **negrito**
}

// Partes fixas do contrato, guardadas no banco
export interface ContractTemplate {
  seller: { name: string; description: string };
  witnesses: { name: string; cpf: string }[];
  readjust: ContractBlock[];
  acceptance: ContractBlock[];
  pages: string; // PDF do Word em base64: folha em branco com cabeçalho, cláusulas e anexo
  signature: { date: number; buyer: number }; // alturas na última folha das cláusulas
}

// O que a tela de gerar contrato pede. Parte fica salva no cadastro, em "details"
export interface ContractForm {
  date: string; // assinatura, aaaa-mm-dd
  street: string;
  area: string;
  nationality: string;
  job: string;
  document: string;
  entranceTerms: string; // como a entrada (ou o valor à vista) é paga
  secondName: string;
  secondDetails: string;
}

const detailKeys = ["nationality", "job", "document", "street", "secondName", "secondDetails"] as const;

export const isValidDetails = (details: unknown): details is ContractDetails =>
  typeof details === "object" &&
  details !== null &&
  !Array.isArray(details) &&
  Object.entries(details).every(
    ([key, value]) =>
      (detailKeys as readonly string[]).includes(key) &&
      (value === null || (typeof value === "string" && value.length <= 600)),
  );

// O que fica salvo no cadastro, sem espaços sobrando. Campo vazio não é guardado.
export const cleanDetails = (details: ContractDetails): ContractDetails =>
  Object.fromEntries(detailKeys.map((key) => [key, details[key]?.trim() || null]));

export type ContractClient = Pick<
  ClientsDataInterface,
  | "name" | "cpf" | "birth" | "address" | "phone" | "contractNumber" | "phase" | "lote" | "dimension"
  | "price" | "entrance" | "plan" | "startDate" | "paymentList" | "rules"
>;

const BLANK = "____________________"; // para completar à caneta
const orBlank = (value: string) => value.trim() || BLANK;

const money = (value: number) =>
  `R$ ${value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const moneyFull = (value: number) => `${money(value)} (${moneyInWords(value)})`;

const months = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];
const pad = (value: number) => String(value).padStart(2, "0");
const longDate = (date: Date) => `${pad(date.getDate())} de ${months[date.getMonth()]} de ${date.getFullYear()}`;
export function signatureDate(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  return day ? longDate(new Date(year, month - 1, day)) : "____ de ______________ de ______";
}
export const shortDate = (iso: string) => iso.split("-").reverse().join("/");

export interface LoteGroup {
  block: string; // quadra
  lotes: string; // "01, 02 e 03", ou o texto do cadastro quando há metade de lote
  numeric: boolean;
}

// "Quadra 11 - Lote 1, Quadra 11 - Lote 2" e "Quadra 11 - Lotes 1 e 2" viram { block: "11", lotes: "01 e 02" }
export function groupLotes(label: string): LoteGroup[] {
  const byBlock = new Map<string, string[]>();
  for (const part of label.split(/,\s*(?=Quadra)/i)) {
    const [, block, lotes] = part.match(/^\s*Quadra\s*(\d+)\s*-\s*(.+?)\s*$/i) ?? [];
    if (!block) return [{ block: "", lotes: label, numeric: false }];
    byBlock.set(pad(Number(block)), [...(byBlock.get(pad(Number(block))) ?? []), lotes]);
  }
  return [...byBlock].map(([block, parts]) => {
    const texts = parts.map((text) => text.replace(/^Lotes?\s*/i, ""));
    const numeric = texts.every((text) => /^[\d\s,ea o]+$/.test(text));
    const joined = texts.length > 1 ? `${texts.slice(0, -1).join(", ")} e ${texts.at(-1)}` : texts[0];
    return { block, lotes: numeric ? joined.replace(/\d+/g, (n) => pad(Number(n))) : joined, numeric };
  });
}

// Soma das áreas do cadastro. Vazio quando falta a área de algum lote, para ser preenchida à mão.
export function totalArea(dimension: string, label: string): string {
  const areas = [...dimension.matchAll(/(\d+(?:[.,]\d+)?)\s*m²(?=\s*(?:,|$))/g)].map(([, value]) =>
    Number(value.replace(",", ".")),
  );
  const lotes = label.split(/,\s*(?=Quadra)/i).length;
  if (!areas.length || (areas.length !== lotes && areas.length !== 1) || (lotes > 1 && areas.length === 1)) return "";
  return areas.reduce((total, area) => total + area, 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
}

// Só as regras que não aparecem em outro ponto do contrato
const specialRules = ({ rules }: ContractClient) =>
  rules ? describeRules({ noReadjust: rules.noReadjust, surcharges: rules.surcharges }) : [];

export function paymentTerms(client: ContractClient, entranceTerms: string) {
  const { plan, price, rules } = client;
  const terms = orBlank(entranceTerms).replace(/\d{2}\/\d{2}\/\d{4}/g, "**$&**");
  if (plan === 0) {
    return {
      total: moneyFull(price),
      items: [
        `**${moneyFull(price)}** em parcela única, ${terms}, cuja quitação será dada automaticamente após a efetivação do crédito na conta do vendedor.`,
      ],
    };
  }
  const financed = financedPrice(client);
  const entrance = client.entrance || price * 0.1;
  const interval = rules?.interval || 1;
  const frequency =
    12 % interval === 0
      ? `com ${12 / interval} ${interval === 12 ? "parcela" : "parcelas"} ao ano`
      : `com uma parcela a cada ${interval} meses`;
  const first = installmentDueDate(client, 1);
  const day = rules?.dueDay || Number(client.startDate.split("-")[0]);
  const special = specialRules(client);
  return {
    total: moneyFull(financed + entrance),
    items: [
      `**${moneyFull(entrance)}** de entrada ${terms}, cuja quitação será dada automaticamente após a efetivação do crédito na conta do vendedor, e o restante na forma abaixo:`,
      `**SALDO DEVEDOR: ${moneyFull(financed)}** sendo estes divididos em ${plan}x de ${money(installmentValue(financed, plan, 1))} ${frequency}, onde cada parcela será nos dias ${pad(day)} de cada mês, a partir de ${longDate(first)}.`,
      ...(special.length ? [`**CONDIÇÕES PRÓPRIAS DESTE CONTRATO:** ${special.join("; ")}.`] : []),
    ],
  };
}

export function buyerText(client: ContractClient, form: ContractForm) {
  const document = form.document.trim() ? `${form.document.trim()} e ` : "";
  return `**1) ${client.name.toUpperCase()}**, nascido(a) em ${client.birth.replaceAll("-", "/")}, ${orBlank(form.nationality)}, ${orBlank(form.job)}, portador(a) do ${document}CPF/MF ${client.cpf} e residente(s) e domiciliado(s) à ${client.address}. Telefone contato: ${client.phone}.`;
}

// Endereço e unidades, como saem no quadro resumo
export function unitText(client: ContractClient, form: ContractForm) {
  const groups = groupLotes(client.lote);
  const codes = groups
    .map(({ block, lotes, numeric }) =>
      block ? `Q${block}-${numeric ? lotes.replace(/\d+/g, "L$&").toUpperCase() : lotes.toUpperCase()}` : lotes,
    )
    .join(", ");
  return {
    address: `${orBlank(form.street).toUpperCase()}, S/N, ${codes}, BAIRRO NOVENTA, COCAL – PI.`,
    unit: groups.map(({ block, lotes }) => (block ? `${lotes}** da **QUADRA ${block}` : lotes)).join("; "),
  };
}

export const annexFields = (client: ContractClient, form: ContractForm) => ({
  number: client.contractNumber.split("-")[1] ?? client.contractNumber,
  area: form.area.trim(),
});
