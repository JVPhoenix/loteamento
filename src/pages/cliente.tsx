import { ChangePasswordForm } from "@/components/account";
import ContractView from "@/components/clients/ContractView";
import { Loading } from "@/components/Loading";
import { Card, Field, inputStyle, PageTitle, primaryButton, smallButton } from "@/components/ui";
import { useSession } from "@/context/SessionContext";
import { ClientsDataInterface, PageSelector } from "@/types";
import { ArrowLeft, KeyRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";

function MyContracts() {
  const { isStaff } = useSession();
  const [contracts, setContracts] = useState<ClientsDataInterface[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [selectedId, setSelectedId] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const response = await fetch("/api/meus-contratos");
        if (!response.ok) throw new Error(`Erro ${response.status} ao carregar os contratos`);
        setContracts(await response.json());
      } catch (error) {
        console.error(error);
        setFailed(true);
      }
    })();
  }, []);

  if (failed) return <p role="alert">Não foi possível carregar agora. Atualize a página para tentar de novo.</p>;
  if (!contracts) return <Loading />;
  if (!contracts.length) {
    return isStaff ? (
      <Card>
        <p>Nenhum contrato no seu CPF. Se você tem um, peça a um administrador para cadastrar o seu CPF na tela Equipe.</p>
        <Link className={`${primaryButton} self-start`} href={PageSelector.Admin}>
          Ir para o Dashboard
        </Link>
      </Card>
    ) : (
      <p>Nenhum contrato encontrado para o seu CPF. Fale com o escritório.</p>
    );
  }

  const selected = contracts.length === 1 ? contracts[0] : contracts.find(({ id }) => id === selectedId);
  return (
    <>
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
      {selected && (
        <div key={selected.id} className="flex animate-page flex-col gap-4">
          <ContractView client={selected} />
        </div>
      )}
    </>
  );
}

export default function ClientArea() {
  const { user, loading } = useSession();
  const { replace } = useRouter();
  const [changing, setChanging] = useState(false);
  const ready = !!user && !user.mustChange;

  useEffect(() => {
    if (!loading && !ready) replace(PageSelector.Login);
  }, [loading, ready, replace]);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4 md:p-6">
      <PageTitle>Área do cliente</PageTitle>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold text-yellow1">Área do cliente</h1>
        {ready && (
          <button type="button" className={smallButton} onClick={() => setChanging(!changing)}>
            {changing ? <ArrowLeft size={16} /> : <KeyRound size={16} />}
            {changing ? "Voltar" : "Trocar a senha"}
          </button>
        )}
      </div>
      {!ready ? (
        <Loading />
      ) : changing ? (
        <ChangePasswordForm onDone={() => setChanging(false)} />
      ) : (
        <MyContracts />
      )}
    </div>
  );
}
