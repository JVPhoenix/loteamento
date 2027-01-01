import fontkit from "@pdf-lib/fontkit";
import { PDFDocument } from "pdf-lib";
import { type ContractClient, type SettlementForm, type SettlementSigner, settlementText, signatureDate } from "./contractDocument.ts";
import { textTools } from "./pdfText.ts";

// Recibo de quitação igual ao modelo em Word. As medidas são em pontos, a partir do alto
// da folha, tiradas dos recibos já feitos no Word.

type Bytes = ArrayBuffer | Uint8Array;
export interface SettlementFiles {
  regular: Bytes; // Arimo, com as medidas da Arial
  bold: Bytes;
  logo: Bytes; // PNG
}

const PAGE: [number, number] = [595.32, 841.92];
const LEFT = 85.1;
const WIDTH = 425.2;
const MIDDLE = LEFT + WIDTH / 2;
const LINE = 20.7;

export async function createSettlementPdf(
  signer: SettlementSigner,
  client: ContractClient,
  form: SettlementForm,
  files: SettlementFiles,
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  pdf.setTitle(`Recibo de Quitação - Contrato ${client.contractNumber}`);
  const embed = (bytes: Bytes) => pdf.embedFont(bytes, { subset: true, features: { liga: false, kern: false } });
  const [regular, bold, logo] = await Promise.all([embed(files.regular), embed(files.bold), pdf.embedPng(files.logo)]);
  const { center, layout, drawLine } = textTools(regular, bold);

  const page = pdf.addPage(PAGE);
  page.drawImage(logo, { x: 248.05, y: 692.54, width: 99.15, height: 92.98 });
  center(page, "RECIBO DE QUITAÇÃO", MIDDLE, 183.68, bold, 14);

  let y = 230.12 - LINE;
  for (const line of layout({ text: settlementText(signer, client, form), line: LINE }, LEFT, WIDTH)) {
    y += LINE;
    drawLine(page, line, y);
  }
  // Com dois compradores o texto cresce, e a assinatura continua dentro da folha
  const dateAt = y + 82.8;
  const signatureAt = Math.min(dateAt + 195.86, 745);
  center(page, `Cocal - PI, ${signatureDate(form.date)}.`, MIDDLE, dateAt, regular);
  center(page, "_".repeat(63), MIDDLE + 0.5, signatureAt, regular);
  center(page, signer.name, MIDDLE, signatureAt + 22.86, bold);
  return pdf.save();
}
