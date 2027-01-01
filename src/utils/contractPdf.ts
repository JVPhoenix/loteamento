import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFPage } from "pdf-lib";
import {
  annexFields,
  buyerText,
  type ContractClient,
  type ContractForm,
  type ContractTemplate,
  paymentTerms,
  signatureDate,
  unitText,
} from "./contractDocument.ts";
import { textTools, type Paragraph } from "./pdfText.ts";

// Refaz no PDF o quadro resumo do modelo em Word. As cláusulas e o anexo são as próprias
// páginas que o Word gerou (template.pages), e aqui só recebem os campos do cliente.
// As medidas são em pontos, a partir do alto da folha, tiradas de um contrato feito no Word.

export interface ContractFonts {
  regular: ArrayBuffer | Uint8Array; // Arimo, com as medidas da Arial
  bold: ArrayBuffer | Uint8Array;
  serif: ArrayBuffer | Uint8Array; // Tinos, com as medidas da Times New Roman
}

const SIZE = 12;
const ASCENT = 11.26; // do alto da linha até a base das letras
const BORDER = 0.48;
const LEFT = 63.78; // borda esquerda da tabela
const RIGHT = 562.26;
const PADDING = 5.64;
const TOP = 78.24;
const BOTTOM = 730.2;
const LINE = { single: 13.8, normal: 14.25, wide: 14.4, loose: 14.9 }; // alturas de linha do modelo

export async function createContractPdf(
  template: ContractTemplate,
  client: ContractClient,
  form: ContractForm,
  fonts: ContractFonts,
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  pdf.setTitle(`Contrato ${client.contractNumber}`);
  const base = await PDFDocument.load(template.pages);
  const embed = (bytes: ArrayBuffer | Uint8Array) =>
    pdf.embedFont(bytes, { subset: true, features: { liga: false, kern: false } });
  const [regular, bold, serif] = await Promise.all([fonts.regular, fonts.bold, fonts.serif].map(embed));
  const { draw, center, right, layout, drawLine } = textTools(regular, bold);

  // TABELA

  const pages: PDFPage[] = [];
  let page!: PDFPage;
  let y = TOP;
  const newPage = async () => {
    const [copy] = await pdf.copyPages(base, [0]);
    page = pdf.addPage(copy);
    pages.push(page);
    y = TOP;
  };
  const stroke = (x1: number, y1: number, x2: number, y2: number) =>
    page.drawRectangle({
      x: x1,
      y: page.getHeight() - y2,
      width: x2 - x1,
      height: y2 - y1,
      color: rgb(0, 0, 0),
    });
  const horizontal = (at: number) => stroke(LEFT, at, RIGHT + BORDER, at + BORDER);
  const sides = (from: number, to: number, columns = [LEFT, RIGHT]) =>
    columns.forEach((x) => stroke(x, from, x + BORDER, to));

  const measure = (paragraphs: Paragraph[], width: number) =>
    paragraphs.map((paragraph) => layout(paragraph, LEFT + PADDING, width));
  const heightOf = (blocks: ReturnType<typeof measure>) =>
    blocks.flat().reduce((total, { height }) => total + height, 0);

  // Uma linha da tabela, que pode continuar na folha seguinte
  const row = async (blocks: ReturnType<typeof measure>, minimum = 0) => {
    let start = y;
    const lines = blocks.flat();
    y += BORDER;
    for (let index = 0; index < lines.length; index++) {
      const line = lines[index];
      const next = line.keep ? (lines[index + 1]?.height ?? 0) : 0;
      const isStart = index === 0 || !lines[index - 1].keep;
      if (isStart && y + line.height + next > BOTTOM && y > TOP + BORDER) {
        sides(start, y);
        horizontal(y);
        await newPage();
        horizontal(y);
        start = y;
        y += BORDER;
      }
      drawLine(page, line, y + ASCENT);
      y += line.height;
    }
    y = Math.max(y, start + BORDER + minimum);
    sides(start, y);
    horizontal(y);
  };

  // Título de item. Vai para a folha seguinte se a linha de baixo não couber inteira.
  const heading = async (text: string, middle: number, height: number, following: number) => {
    if (y + height + following + BORDER * 2 > BOTTOM && following < BOTTOM - TOP) {
      await newPage();
      horizontal(y);
    }
    const start = y;
    center(page, text, middle, y + BORDER + ASCENT, bold);
    y += BORDER + height;
    sides(start, y);
    horizontal(y);
  };

  const { total, items } = paymentTerms(client, form.entranceTerms);
  const FULL = 488.7; // largura do texto
  const second = form.secondName.trim().toUpperCase();
  const { address, unit } = unitText(client, form);
  const wide = (text: string, label?: string): Paragraph => ({ text, label, line: LINE.wide, after: 0.25 });

  await newPage();
  center(page, "QUADRO RESUMO", 313.75, 91.4, bold, 14);

  // Unidade, endereço e número do contrato
  y = 110.5;
  horizontal(y);
  const first = y;
  const cells = [
    { x: 69.42, width: 72.9, texts: ["**UNIDADE E ENDEREÇO:**"] },
    { x: 152.3, width: 225.8, texts: [`**${address}**`, `**${client.phase}ª FASE LOTEAMENTO R. MARTINS.**`] },
    { x: 388.18, width: 169.7, texts: [`**CONTRATO Nº:** **${client.contractNumber}**`] },
  ].map(({ x, width, texts }) =>
    texts.flatMap((text) => layout({ text, line: LINE.wide, align: "left" }, x, width)),
  );
  for (const lines of cells) lines.forEach((line, index) => drawLine(page, line, y + BORDER + ASCENT + index * LINE.wide));
  y += BORDER + Math.max(...cells.map(({ length }) => length)) * LINE.wide;
  sides(first, y, [LEFT, 146.7, 382.5, RIGHT]);
  horizontal(y);

  const seller = measure([{ text: template.seller.description, line: LINE.normal, after: 0.15 }], 483);
  const buyers = measure(
    [
      wide(buyerText(client, form)),
      ...(second ? [wide(`**2) ${second}**, ${form.secondDetails.trim() || "____________________"}`)] : []),
    ],
    FULL,
  );
  const property = measure(
    [wide(`O imóvel objeto do presente contrato é(são) a(s) **UNIDADE(S) ${unit}** conforme memorial descritivo.`)],
    FULL,
  );
  const price = measure(
    [
      wide(`**VALOR TOTAL DA VENDA: ${total}** que serão pagos da seguinte forma:`),
      wide(""), // à vista ou a prazo, desenhada abaixo
      ...items.map((text, index) => wide(text, `**${"abc"[index]})`)),
      wide(""),
    ],
    FULL,
  );
  const readjust = measure(
    template.readjust.flatMap(({ text, label }, index, all) => {
      const last = index === all.length - 1;
      const paragraph = { text, label, line: last ? LINE.loose : LINE.single };
      return last ? [{ text: "", line: LINE.single }, paragraph] : [paragraph];
    }),
    FULL,
  );
  const acceptance = measure(
    template.acceptance.flatMap(({ text }, index) => [
      ...(index ? [{ text: "", line: LINE.loose }] : []),
      { text, line: LINE.loose },
    ]),
    FULL,
  );

  await heading("I – VENDEDOR", 310.45, 15.1, heightOf(seller));
  await row(seller, 47.35);
  await heading("II- COMPRADOR(ES)", 310.2, 13.8, heightOf(buyers));
  await row(buyers);
  await heading("III - IMÓVEL", 306.65, 14.9, heightOf(property));
  await row(property);
  await heading("IV – PREÇO E CONDIÇÕES DE PAGAMENTO", 306.6, 14.9, heightOf(price));
  const optionsAt = y + BORDER + heightOf(price.slice(0, 1)) + ASCENT;
  const pricePage = page;
  await row(price);
  const chosen = client.plan === 0;
  let x = LEFT + PADDING;
  for (const [checked, name] of [[chosen, "AVISTA"], [!chosen, "A PRAZO"]] as const) {
    draw(pricePage, "(", x, optionsAt, bold);
    if (checked) draw(pricePage, "X", x + 14, optionsAt, bold);
    x += checked ? 32 : 27.38;
    draw(pricePage, ")", x, optionsAt, bold);
    draw(pricePage, name, x + 7.32, optionsAt, bold);
    x += 81.34;
  }
  await row(readjust);
  await heading("V – CONTRATO", 306.7, 13.8, heightOf(acceptance));
  await row(acceptance);

  // ASSINATURAS DO QUADRO RESUMO

  // Com dois compradores, as duas assinaturas ficam no espaço que o modelo deixa para uma
  if (y + 345 > 775) {
    await newPage();
    y = TOP;
  }
  const at = (offset: number) => y + offset;
  const date = `Cocal - PI, ${signatureDate(form.date)}.`;
  const name = client.name.toUpperCase();
  const buyerLine = (target: PDFPage, position: number, text: string) => {
    draw(target, "COMPRADOR(ES):", LEFT, position, serif);
    draw(target, "_".repeat(54), 186.14, position, serif);
    center(target, text, 331.5, position + 14.4, serif);
  };
  right(page, date, 563.74, at(42.8), regular);
  draw(page, "VENDEDOR:", LEFT, at(101.4), serif);
  draw(page, "_".repeat(53), 191, at(101.4), serif);
  draw(page, template.seller.name, 247, at(115.8), serif);
  draw(page, "(OU O PROCURADOR)", 280.96, at(130.6), serif);
  if (second) buyerLine(page, at(172), name);
  buyerLine(page, at(205), second || name);
  draw(page, "Testemunhas:", LEFT, at(279), serif);
  template.witnesses.forEach((witness, index) => {
    const column = index ? 331.3 : LEFT;
    draw(page, `${index + 1}°)${"_".repeat(index ? 36 : 35)}`, column, at(323.6), serif);
    const lines = [""];
    for (const word of `NOME: ${witness.name}`.split(" ")) {
      const longer = `${lines[lines.length - 1]} ${word}`.trim();
      if (serif.widthOfTextAtSize(longer, SIZE) > 231) lines.push(word);
      else lines[lines.length - 1] = longer;
    }
    [...lines, `CPF: ${witness.cpf}`].forEach((text, line) =>
      draw(page, text, column, at(352.4 + line * 14.42), serif),
    );
  });
  pages.forEach((sheet, index) =>
    draw(sheet, `Pág.  ${index + 1} / ${pages.length}`, 519.18, 809.6, serif, 10, 0.75),
  );

  // CLÁUSULAS E ANEXO

  const fixed = await pdf.copyPages(base, base.getPageIndices().slice(1));
  fixed.forEach((sheet) => pdf.addPage(sheet));
  const [signature, annex, annexEnd] = fixed.slice(-3);

  const { date: dateAt, buyer: buyerAt } = template.signature;
  right(signature, date, 546.72, dateAt, serif);
  center(signature, second || name, 322.9, buyerAt, serif);
  if (second) {
    draw(signature, "COMPRADOR(ES):", LEFT, buyerAt - 44, serif);
    draw(signature, "_".repeat(54), 171.18, buyerAt - 44, serif);
    center(signature, name, 322.9, buyerAt - 29.6, serif);
  }

  const fields = annexFields(client, form);
  draw(annex, fields.number, 148.94, 114.5, serif);
  draw(annex, fields.area, 440.94, 114.5, serif);
  // Nome comprido diminui para caber na caixa
  const boxed = (text: string, position: number) =>
    draw(annex, text, 147.2, position, serif, Math.min(SIZE, (SIZE * 239) / serif.widthOfTextAtSize(text, SIZE)));
  boxed(name, 192.7);
  draw(annex, client.cpf, 437.88, 192.7, serif);
  if (second) boxed(second, 209.6);
  right(annexEnd, date, 560.52, 220.9, serif);

  return pdf.save();
}
