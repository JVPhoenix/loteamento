import type { Content, TableCell, TDocumentDefinitions } from "pdfmake/interfaces";
import type { ClientsDataInterface } from "../types/index.ts";
import { describeRules, financedPrice, installmentDueDate, installmentValue } from "./contract.ts";
import { moneyInWords } from "./inWords.ts";

export interface ContractBlock {
  label?: string; // "a)", "b.1)"
  text: string;
  title?: boolean;
}

// Partes fixas do contrato, guardadas no banco
export interface ContractTemplate {
  seller: { name: string; description: string };
  witnesses: { name: string; cpf: string }[];
  readjust: ContractBlock[];
  acceptance: ContractBlock[];
  clauses: ContractBlock[];
  annex: ContractBlock[]; // com {{reajuste}}, {{quadra}} e {{lote}}
}

// O que o cadastro do cliente não tem, preenchido na hora de gerar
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
function signatureDate(iso: string) {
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

// Mês em que a parcela sobe pela primeira vez
function firstReadjust(client: ContractClient) {
  if (client.plan <= 12 || client.rules?.noReadjust) return "não se aplica";
  const date = installmentDueDate(client, 13);
  return `${months[date.getMonth()]} de ${date.getFullYear()}`;
}

export function paymentTerms(client: ContractClient, entranceTerms: string) {
  const { plan, price, rules } = client;
  const terms = orBlank(entranceTerms);
  if (plan === 0) {
    return {
      total: price,
      items: [
        `${moneyFull(price)} em parcela única, ${terms}, cuja quitação será dada automaticamente após a efetivação do crédito na conta do vendedor.`,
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
    total: financed + entrance,
    items: [
      `${moneyFull(entrance)} de entrada ${terms}, cuja quitação será dada automaticamente após a efetivação do crédito na conta do vendedor, e o restante na forma abaixo:`,
      `SALDO DEVEDOR: ${moneyFull(financed)} sendo estes divididos em ${plan}x de ${money(installmentValue(financed, plan, 1))} ${frequency}, onde cada parcela será nos dias ${pad(day)} de cada mês, a partir de ${longDate(first)}.`,
      ...(special.length ? [`CONDIÇÕES PRÓPRIAS DESTE CONTRATO: ${special.join("; ")}.`] : []),
    ],
  };
}

export function buyerText(client: ContractClient, form: ContractForm) {
  const document = form.document.trim() ? `${form.document.trim()} e ` : "";
  return `1) ${client.name.toUpperCase()}, nascido(a) em ${client.birth.replaceAll("-", "/")}, ${orBlank(form.nationality)}, ${orBlank(form.job)}, portador(a) do ${document}CPF/MF ${client.cpf} e residente(s) e domiciliado(s) à ${client.address}. Telefone contato: ${client.phone}.`;
}

// DOCUMENTO

const level = ({ label = "" }: ContractBlock) => (/\.\d/.test(label) ? 1 : 0);
const block = (item: ContractBlock): Content => {
  if (item.title) return { text: item.text, bold: true, margin: [0, 8, 0, 4], headlineLevel: 1 };
  if (!item.label) return { text: item.text, alignment: "justify", margin: [0, 0, 0, 4] };
  return {
    columns: [
      { text: item.label, width: 26 },
      { text: item.text, alignment: "justify", width: "*" },
    ],
    margin: [level(item) * 22, 0, 0, 4],
  };
};

const LINE = "_____________________________________________";

function signatures(template: ContractTemplate, form: ContractForm, client: ContractClient): Content {
  const line = (role: string, name: string, note?: string): Content => ({
    stack: [`${role}: ${LINE}`, { text: name, bold: true }, ...(note ? [note] : [])],
    alignment: "center",
    margin: [0, 18, 0, 0],
  });
  return {
    unbreakable: true,
    stack: [
      { text: `Cocal - PI, ${signatureDate(form.date)}.`, margin: [0, 12, 0, 0] },
      line("VENDEDOR", template.seller.name, "(OU O PROCURADOR)"),
      line("COMPRADOR(ES)", client.name.toUpperCase()),
      ...(form.secondName.trim() ? [line("COMPRADOR(ES)", form.secondName.trim().toUpperCase())] : []),
      { text: "Testemunhas:", margin: [0, 14, 0, 12] },
      {
        columns: template.witnesses.map(({ name, cpf }, index) => ({
          stack: [`${index + 1}°) ______________________________`, `NOME: ${name}`, `CPF: ${cpf}`],
        })),
        columnGap: 16,
      },
    ],
  };
}

export function buildContract(
  template: ContractTemplate,
  client: ContractClient,
  form: ContractForm,
  logo?: string, // imagem em data URL
): TDocumentDefinitions {
  const groups = groupLotes(client.lote);
  const codes = groups
    .map(({ block, lotes, numeric }) =>
      block ? `Q${block}-${numeric ? lotes.replace(/\d+/g, "L$&").toUpperCase() : lotes.toUpperCase()}` : lotes,
    )
    .join(", ");
  const unit = groups
    .map(({ block, lotes }) => (block ? `${lotes} da QUADRA ${block}` : lotes))
    .join("; ");
  const { total, items } = paymentTerms(client, form.entranceTerms);
  const mark = (checked: boolean) => (checked ? "(   X   )" : "(       )");
  const fields: Record<string, string> = {
    reajuste: firstReadjust(client),
    quadra: groups.map(({ block }) => block).join(", "),
    lote: groups.map(({ lotes }) => lotes).join("; "),
  };
  const filled = (item: ContractBlock): ContractBlock => ({
    ...item,
    text: item.text.replace(/\{\{(\w+)\}\}/g, (_, key) => fields[key] ?? BLANK),
  });

  const heading = (text: string): TableCell[] => [{ text, bold: true, colSpan: 3, fillColor: "#eeeeee" }, "", ""];
  const row = (...stack: Content[]): TableCell[] => [{ stack, colSpan: 3 }, "", ""];
  const paragraph = (text: string): Content => ({ text, alignment: "justify", margin: [0, 0, 0, 4] });

  return {
    pageSize: "A4",
    pageMargins: [56, 84, 42, 74],
    info: { title: `Contrato ${client.contractNumber}`, author: "Loteamento R. Martins" },
    defaultStyle: { fontSize: 9.5, lineHeight: 1.1 },
    header: () => ({
      columns: [
        ...(logo ? [{ image: logo, width: 48 }] : []),
        {
          text: "LOTEAMENTO R. MARTINS\nCompromisso de Compra e Venda de Imóvel\nRODOVIA PI-309 – NOVENTA, COCAL-PI",
          alignment: "right" as const,
          fontSize: 9,
          margin: [0, 8, 0, 0],
        },
      ],
      margin: [56, 22, 42, 0],
    }),
    // Espaço para a rubrica em todas as folhas
    footer: (page, pages) => ({
      stack: [
        {
          columns: [
            { text: "____________________\nVENDEDOR", alignment: "center" },
            { text: "____________________\nCOMPRADOR(ES)", alignment: "center" },
          ],
          margin: [0, 0, 0, 6],
        },
        {
          columns: [
            {
              text: `Contrato nº ${client.contractNumber}. O QUADRO RESUMO, as CLÁUSULAS E CONDIÇÕES e o ANEXO Nº 1 integram juntos o Compromisso de Compra e Venda de Imóvel do Loteamento R. Martins.`,
              width: "*",
            },
            { text: `Pág. ${page} / ${pages}`, width: 60, alignment: "right" },
          ],
        },
      ],
      fontSize: 7.5,
      margin: [56, 14, 42, 0],
    }),
    // Título de cláusula não fica sozinho no fim da folha
    pageBreakBefore: (node, { getFollowingNodesOnPage }) =>
      node.headlineLevel === 1 && getFollowingNodesOnPage().length === 0,
    content: [
      { text: "QUADRO RESUMO", bold: true, fontSize: 13, alignment: "center", margin: [0, 0, 0, 8] },
      {
        table: {
          widths: [90, "*", 120],
          body: [
            [
              { text: "UNIDADE E ENDEREÇO:", bold: true },
              {
                text: `${orBlank(form.street).toUpperCase()}, S/N, ${codes}, BAIRRO NOVENTA, COCAL – PI. ${client.phase}ª FASE LOTEAMENTO R. MARTINS.`,
              },
              { text: `CONTRATO Nº: ${client.contractNumber}`, bold: true },
            ],
            heading("I – VENDEDOR"),
            row(paragraph(template.seller.description)),
            heading("II – COMPRADOR(ES)"),
            row(
              paragraph(buyerText(client, form)),
              ...(form.secondName.trim()
                ? [paragraph(`2) ${form.secondName.trim().toUpperCase()}, ${orBlank(form.secondDetails)}`)]
                : []),
            ),
            heading("III – IMÓVEL"),
            row(
              paragraph(
                `O imóvel objeto do presente contrato é(são) a(s) UNIDADE(S) ${unit} conforme memorial descritivo.`,
              ),
            ),
            heading("IV – PREÇO E CONDIÇÕES DE PAGAMENTO"),
            row(
              paragraph(`VALOR TOTAL DA VENDA: ${moneyFull(total)} que serão pagos da seguinte forma:`),
              paragraph(`${mark(client.plan === 0)} À VISTA          ${mark(client.plan > 0)} A PRAZO`),
              ...items.map((text, index) => block({ label: `${"abc"[index]})`, text })),
              ...template.readjust.map(block),
            ),
            heading("V – CONTRATO"),
            row(...template.acceptance.map(block)),
          ],
        },
      },
      signatures(template, form, client),
      { text: "", pageBreak: "after" },
      ...template.clauses.map(block),
      signatures(template, form, client),
      {
        text: "ANEXO Nº 1 - CONCLUSÃO DO COMPROMISSO DE VENDA E COMPRA",
        bold: true,
        fontSize: 12,
        alignment: "center",
        pageBreak: "before",
        margin: [0, 0, 0, 8],
      },
      {
        table: {
          widths: ["*", "*"],
          body: [
            [`CONTRATO: ${client.contractNumber}`, `ÁREA: ${orBlank(form.area)} m²`],
            [`COMPRADOR(A)(ES): ${client.name.toUpperCase()}`, `CPF: ${client.cpf}`],
            ...(form.secondName.trim() ? [[`COMPRADOR(A)(ES): ${form.secondName.trim().toUpperCase()}`, ""]] : []),
          ],
        },
        margin: [0, 0, 0, 8],
      },
      ...template.annex.map((item) => block(filled(item))),
      {
        unbreakable: true,
        stack: [
          { text: `Cocal - PI, ${signatureDate(form.date)}.`, margin: [0, 12, 0, 24] },
          {
            columns: ["VENDEDOR", "ATENDENTE", "COMPRADOR", ...(form.secondName.trim() ? ["COMPRADOR"] : [])].map(
              (role) => ({ text: `____________________\n${role}`, alignment: "center" as const }),
            ),
          },
        ],
      },
    ],
  };
}
