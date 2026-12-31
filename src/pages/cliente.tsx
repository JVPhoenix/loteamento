import ContractView from "@/components/clients/ContractView";
import { Card, ErrorText, Field, inputStyle, linkButton, PageTitle, primaryButton } from "@/components/ui";
import { ClientsDataInterface } from "@/types";
import { maskCpf } from "@/utils/sale";
import { FormEvent, useState } from "react";

export default function ClientArea() {
  const [cpf, setCpf] = useState("");
  const [birth, setBirth] = useState("");
  const [contracts, setContracts] = useState<ClientsDataInterface[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const selected = contracts.length === 1 ? contracts[0] : contracts.find(({ id }) => id === selectedId);

  const search = async (event: FormEvent) => {
    event.preventDefault();
    if (cpf.replace(/\D/g, "").length !== 11 || !birth) return setError("Preencha o CPF e a data de nascimento");
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/client-search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cpf, birth: birth.split("-").reverse().join("-") }),
      });
      if (!response.ok) throw new Error(`Erro ${response.status} na consulta`);
      const found: ClientsDataInterface[] = await response.json();
      setContracts(found);
      if (!found.length) setError("Nenhum contrato encontrado com este CPF e esta data de nascimento");
    } catch (failure) {
      console.error(failure);
      setError("Não foi possível consultar agora. Tente novamente.");
    }
    setBusy(false);
  };

  const leave = () => {
    setContracts([]);
    setSelectedId("");
    setCpf("");
    setBirth("");
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4 md:p-6">
      <PageTitle>Área do cliente</PageTitle>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold text-yellow1">Área do cliente</h1>
        {contracts.length > 0 && (
          <button type="button" className={linkButton} onClick={leave}>
            Fazer outra consulta
          </button>
        )}
      </div>

      {!contracts.length && (
        <form onSubmit={search} noValidate className="w-full max-w-md">
          <Card title="Veja o seu contrato">
            <Field label="CPF">
              <input
                className={inputStyle}
                inputMode="numeric"
                autoComplete="off"
                placeholder="000.000.000-00"
                value={cpf}
                onChange={(e) => setCpf(maskCpf(e.target.value))}
              />
            </Field>
            <Field label="Data de nascimento">
              <input type="date" className={inputStyle} value={birth} onChange={(e) => setBirth(e.target.value)} />
            </Field>
            <div role="alert">
              <ErrorText>{error}</ErrorText>
            </div>
            <button type="submit" className={primaryButton} disabled={busy}>
              {busy ? "Consultando..." : "Ver contrato"}
            </button>
          </Card>
        </form>
      )}

      {contracts.length > 1 && (
        <Field label="Escolha o contrato">
          <select className={inputStyle} value={selectedId} onChange={(e) => setSelectedId(e.target.value)}>
            <option value="">Selecione...</option>
            {contracts.map((contract) => (
              <option key={contract.id} value={contract.id}>
                {contract.contractNumber} · {contract.lote}
                {!contract.status && " (encerrado)"}
              </option>
            ))}
          </select>
        </Field>
      )}
      {selected && <ContractView client={selected} />}
    </div>
  );
}
