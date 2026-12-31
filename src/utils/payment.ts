export interface Payment {
  date: string; // dd-mm-aaaa
  amount: number;
  fee: number;
}

export const parseDate = (date: string) => {
  const [day, month, year] = date.split("-").map(Number);
  return new Date(year, month - 1, day);
};

const isMoney = (value: unknown, min: number) =>
  typeof value === "number" && Number.isFinite(value) && value >= min && value <= 1e7;

// Usada na tela e no servidor
export function paymentError(payment: Payment, today = new Date()): string {
  const { date, amount, fee } = payment ?? {};
  if (typeof date !== "string" || !/^\d{2}-\d{2}-\d{4}$/.test(date)) return "Informe a data do pagamento";
  const day = parseDate(date);
  if (day.getDate() !== Number(date.slice(0, 2)) || day.getFullYear() < 2015) return "A data não existe";
  // Um dia de folga, porque o servidor usa outro fuso horário
  if (day.getTime() > today.getTime() + 24 * 60 * 60 * 1000) return "A data não pode ser no futuro";
  if (!isMoney(amount, 0.01)) return "Informe o valor recebido";
  if (!isMoney(fee, 0)) return "Multa inválida";
  return "";
}
