import { rgb, type PDFFont, type PDFPage } from "pdf-lib";

// Texto dos documentos em PDF com as quebras e o alinhamento do Word.
// As alturas são contadas a partir do alto da folha.

const SIZE = 12;
const SMALL = 11;
const TAB = 35.42;

interface Word {
  parts: { text: string; font: PDFFont; size: number }[];
  width: number;
  space: number; // largura do espaço depois dela, 0 se vier colada na próxima
}
export interface Line {
  words: Word[];
  x: number;
  stretch: number; // a mais em cada espaço, para justificar
  label?: string; // marcador antes do texto, "a)"
  height: number;
  keep?: boolean; // não separar da linha seguinte
}
export interface Paragraph {
  text: string; // **negrito** ~~letra menor~~
  label?: string;
  line: number;
  after?: number;
  align?: "left" | "justify";
}

const spacesOf = (words: Word[]) => words.slice(0, -1).filter(({ space }) => space);
const widthOf = (spaces: Word[]) => spaces.reduce((total, { space }) => total + space, 0);

export function textTools(regular: PDFFont, bold: PDFFont) {
  const draw = (page: PDFPage, text: string, x: number, y: number, font: PDFFont, size = SIZE, color = 0) =>
    page.drawText(text, { x, y: page.getHeight() - y, font, size, color: rgb(color, color, color) });
  const center = (page: PDFPage, text: string, middle: number, y: number, font: PDFFont, size = SIZE) =>
    draw(page, text, middle - font.widthOfTextAtSize(text, size) / 2, y, font, size);
  const right = (page: PDFPage, text: string, end: number, y: number, font: PDFFont) =>
    draw(page, text, end - font.widthOfTextAtSize(text, SIZE), y, font);

  // Quebra depois de espaço e depois de hífen, como o Word
  const split = (text: string): Word[] => {
    const words: Word[] = [];
    let current: Word = { parts: [], width: 0, space: 0 };
    let font = regular;
    let size = SIZE;
    const close = (space: number) => {
      if (current.parts.length) words.push({ ...current, space });
      current = { parts: [], width: 0, space: 0 };
    };
    for (const run of text.split(/(\*\*|~~)/)) {
      if (run === "**") font = font === bold ? regular : bold;
      else if (run === "~~") size = size === SMALL ? SIZE : SMALL;
      else
        for (const piece of run.match(/\s+|[^\s-]*-+|[^\s-]+/g) ?? []) {
          if (/^\s/.test(piece)) {
            const space = regular.widthOfTextAtSize(" ", size);
            if (current.parts.length) close(space);
            else if (words.length) words[words.length - 1].space = space;
            continue;
          }
          current.parts.push({ text: piece, font, size });
          current.width += font.widthOfTextAtSize(piece, size);
          if (piece.endsWith("-")) close(0);
        }
    }
    close(0);
    return words;
  };

  const layout = ({ text, label, line, after = 0, align = "justify" }: Paragraph, x: number, width: number) => {
    const lines: Line[] = [];
    let start = label ? TAB : 0;
    let row: Word[] = [];
    let used = 0; // com os espaços entre as palavras
    const close = (last: boolean) => {
      const spaces = spacesOf(row).length;
      const free = width - start - used;
      const stretch = align === "justify" && spaces && (!last || free < 0) ? free / spaces : 0;
      lines.push({ words: row, x: x + start, stretch, height: line });
      start = 0;
      row = [];
      used = 0;
    };
    // O Word aperta os espaços em até 25% para caber mais uma palavra, se isso
    // mexer neles menos da metade do que esticar a linha sem ela. Medido nos contratos.
    const squeezes = (over: number) => {
      const before = widthOf(spacesOf(row));
      const squeeze = over / (before + row[row.length - 1].space);
      return squeeze <= 0.25 && (width - start - used) / before > 2 * squeeze;
    };
    for (const word of split(text)) {
      const space = row.length ? row[row.length - 1].space : 0;
      const over = used + space + word.width - (width - start);
      if (row.length && over > 0.05 && !(align === "justify" && squeezes(over))) close(false);
      used += (row.length ? space : 0) + word.width;
      row.push(word);
    }
    close(true);
    if (label) lines[0].label = label;
    // Uma linha sozinha não fica no fim nem no começo da folha
    if (lines.length > 1) {
      lines[0].keep = true;
      lines[lines.length - 2].keep = true;
    }
    lines[lines.length - 1].height += after;
    return lines;
  };

  const drawLine = (page: PDFPage, { words, x, stretch, label }: Line, y: number) => {
    if (label) draw(page, label.replaceAll("**", ""), x - TAB, y, label.startsWith("**") ? bold : regular);
    let left = x;
    for (const { parts, space } of words) {
      for (const { text, font, size } of parts) {
        draw(page, text, left, y, font, size);
        left += font.widthOfTextAtSize(text, size);
      }
      if (space) left += space + stretch;
    }
  };

  return { draw, center, right, layout, drawLine };
}
