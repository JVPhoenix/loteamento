import type { ContractTemplate } from "./contractDocument";

// Arquivos que os documentos em PDF usam, carregados só na hora de gerar

export async function loadTemplate(phase: number): Promise<ContractTemplate> {
  const response = await fetch(`/api/contrato?etapa=${phase}`);
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.message || "Não foi possível carregar o modelo do contrato");
  return data;
}

// Letras e logo, em public/contrato
export async function loadFile(name: string): Promise<ArrayBuffer> {
  const response = await fetch(`/contrato/${name}`);
  if (!response.ok) throw new Error("Não foi possível carregar os arquivos do documento");
  return response.arrayBuffer();
}

export function savePdf(bytes: Uint8Array, name: string) {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export const todayIso = () => {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
};
