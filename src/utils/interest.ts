import type { LotesDataInterface } from "@/types";

const WHATSAPP_NUMBER = "558699984071"; // o mesmo do link em contacts.ts, que não aceita mensagem pronta

const money = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }).replace(/\s/g, " ");

type InterestLote = Pick<LotesDataInterface, "label" | "size" | "price" | "phase">;

// Alguns lotes estão salvos com o tamanho "VARIAVEL"
const sizeText = (size: string) => (/^vari[aá]vel$/i.test(size.trim()) ? "tamanho variável" : size);

// O que o visitante escolheu no mapa, com os mesmos valores mostrados na tela. *Negrito* é do WhatsApp.
export function interestMessage(lotes: InterestLote[], plans: number[]) {
  const price = lotes.reduce((total, lote) => total + lote.price, 0);
  const several = lotes.length > 1;
  return [
    `Olá! Tenho interesse ${several ? "nestes lotes" : "neste lote"} da ${lotes[0].phase}ª etapa:`,
    "",
    ...lotes.map(({ label, size, price }) => `*${label}* (${sizeText(size)})${several ? `: ${money(price)}` : ""}`),
    "",
    `*${several ? "Total à vista" : "À vista"}:* ${money(price)}`,
    `*A prazo:* entrada de ${money(price / 10)} e mais`,
    ...plans.map((plan) => `${plan}x de ${money(price / plan)}`),
    "",
    "As parcelas têm reajuste de 5% ao ano, a partir do segundo ano.",
  ].join("\n");
}

export const interestLink = (lotes: InterestLote[], plans: number[]) =>
  `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(interestMessage(lotes, plans))}`;
