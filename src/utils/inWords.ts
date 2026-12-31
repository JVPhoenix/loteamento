// Valores por extenso, para o contrato

const units = [
  "zero", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez",
  "onze", "doze", "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove",
];
const tens = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];
const hundreds = [
  "", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos",
  "novecentos",
];

function upTo999(value: number): string {
  if (value === 100) return "cem";
  const parts = [];
  if (value >= 100) parts.push(hundreds[Math.floor(value / 100)]);
  const rest = value % 100;
  if (rest >= 20) {
    parts.push(tens[Math.floor(rest / 10)]);
    if (rest % 10) parts.push(units[rest % 10]);
  } else if (rest) parts.push(units[rest]);
  return parts.join(" e ");
}

// Números inteiros abaixo de 1 bilhão
export function numberInWords(value: number): string {
  if (value === 0) return units[0];
  const millions = Math.floor(value / 1_000_000);
  const thousands = Math.floor(value / 1000) % 1000;
  const rest = value % 1000;
  const parts = [];
  if (millions) parts.push(`${upTo999(millions)} ${millions === 1 ? "milhão" : "milhões"}`);
  if (thousands) parts.push(thousands === 1 ? "mil" : `${upTo999(thousands)} mil`);
  if (rest) parts.push(upTo999(rest));
  // O "e" entra antes do último grupo quando ele é menor que cem ou uma centena exata
  const last = rest || thousands;
  const joinLast = parts.length > 1 && (last < 100 || last % 100 === 0);
  return joinLast ? `${parts.slice(0, -1).join(" ")} e ${parts.at(-1)}` : parts.join(" ");
}

export function moneyInWords(value: number): string {
  const total = Math.round(value * 100);
  const reais = Math.floor(total / 100);
  const cents = total % 100;
  const parts = [];
  if (reais || !cents) {
    const exactMillions = reais >= 1_000_000 && reais % 1_000_000 === 0;
    parts.push(`${numberInWords(reais)} ${exactMillions ? "de " : ""}${reais === 1 ? "real" : "reais"}`);
  }
  if (cents) parts.push(`${numberInWords(cents)} ${cents === 1 ? "centavo" : "centavos"}`);
  return parts.join(" e ");
}
