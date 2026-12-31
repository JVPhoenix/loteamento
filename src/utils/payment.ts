export interface Payment {
  date: string; // dd-mm-aaaa
  amount: number;
  fee: number;
}

export const parseDate = (date: string) => {
  const [day, month, year] = date.split("-").map(Number);
  return new Date(year, month - 1, day);
};

// Recusa dias que não existem, como 31-02, e anos digitados pela metade
export const isRealDate = (date: unknown, minYear: number): date is string => {
  if (typeof date !== "string" || !/^\d{2}-\d{2}-\d{4}$/.test(date)) return false;
  const day = parseDate(date);
  return day.getDate() === Number(date.slice(0, 2)) && day.getFullYear() >= minYear;
};

export function paymentDateError(date: unknown, today = new Date()): string {
  if (!date) return "Informe a data do pagamento";
  if (!isRealDate(date, 2015)) return "A data não existe";
  // Um dia de folga, porque o servidor usa outro fuso horário
  return parseDate(date).getTime() > today.getTime() + 24 * 60 * 60 * 1000 ? "A data não pode ser no futuro" : "";
}

const isMoney = (value: unknown, min: number) =>
  typeof value === "number" && Number.isFinite(value) && value >= min && value <= 1e7;

// Usada na tela e no servidor
export function paymentError(payment: Payment, today = new Date()): string {
  const { date, amount, fee } = payment ?? {};
  const dateError = paymentDateError(date, today);
  if (dateError) return dateError;
  if (!isMoney(amount, 0.01)) return "Informe o valor recebido";
  if (!isMoney(fee, 0)) return "Multa inválida";
  return "";
}
