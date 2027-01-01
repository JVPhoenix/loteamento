// O WhatsApp mostra espaço comum no lugar do espaço especial que a moeda usa
export const plainMoney = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }).replace(/\s/g, " ");

// Abre a conversa com a mensagem escrita. Quem clica ainda precisa apertar enviar.
export const whatsappLink = (number: string, message: string) =>
  `https://wa.me/${number}?text=${encodeURIComponent(message)}`;

// Número para o link, com o código do país. Os cadastros antigos têm o telefone escrito de vários jeitos,
// alguns com dois números: vale o primeiro completo. "" se não houver.
export function whatsappNumber(phone: string) {
  for (const text of phone.split(/[a-zà-ú/,;]+/i)) {
    const number = text.replace(/\D/g, "");
    if (text.includes("+") && number.length >= 10) return number;
    if (number.length === 10 || number.length === 11) return `55${number}`;
  }
  return "";
}
