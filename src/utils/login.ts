export const digits = (value: unknown) => (typeof value === "string" ? value.replace(/\D/g, "") : "");

// CPF com ou sem pontuação vira só números. O resto é nome de usuário.
export function normalizeLogin(value: string) {
  const text = value.trim().toLowerCase();
  const cpf = text.replace(/[.\-\s]/g, "");
  return /^\d{11}$/.test(cpf) ? cpf : text;
}

export const MIN_PASSWORD = 8;

export function passwordError(password: unknown, login: string): string {
  if (typeof password !== "string" || password.length < MIN_PASSWORD || password.length > 200) {
    return `A senha precisa ter pelo menos ${MIN_PASSWORD} caracteres`;
  }
  if (/^[\d\s./-]+$/.test(password)) return "Use pelo menos uma letra, e não só números";
  if (normalizeLogin(password) === normalizeLogin(login)) return "A senha não pode ser igual ao login";
  return "";
}
