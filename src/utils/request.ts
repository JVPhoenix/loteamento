// Envia dados ao servidor do site. Devolve "" quando deu certo, ou a mensagem de erro para mostrar.
export async function send(url: string, method: "POST" | "PUT" | "DELETE", body: unknown): Promise<string> {
  try {
    const response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (response.ok) return "";
    const data = await response.json().catch(() => null);
    return data?.message || "Não foi possível salvar. Nada foi alterado.";
  } catch {
    return "Sem resposta do servidor. Confira se a alteração foi salva antes de tentar de novo.";
  }
}
