import { ChangePasswordForm, SignInForm } from "@/components/account";
import ContractView from "@/components/clients/ContractView";
import { Card, Field, inputStyle, linkButton, PageTitle, primaryButton } from "@/components/ui";
import { useSession } from "@/context/SessionContext";
import { ClientsDataInterface, PageSelector } from "@/types";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useRef, useState } from "react";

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
  if (!contracts) return <p role="status">Carregando...</p>;
  if (!contracts.length) {
    return isStaff ? (
      <Card>
        <p>O seu acesso é da equipe e não tem contrato.</p>
        <Link className={`${primaryButton} self-start`} href={PageSelector.Admin}>
          Ir para o painel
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
      {selected && <ContractView client={selected} />}
    </>
  );
}

export default function ClientArea() {
  const { user, loading, isStaff } = useSession();
  const { replace } = useRouter();
  const [changing, setChanging] = useState(false);

  // Quem é da equipe e acabou de entrar por aqui vai direto para o painel
  const cameToSignIn = useRef(false);
  useEffect(() => {
    if (loading) return;
    if (!user) cameToSignIn.current = true;
    else if (isStaff && cameToSignIn.current) replace(PageSelector.Admin);
  }, [loading, user, isStaff, replace]);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4 md:p-6">
      <PageTitle>Área do cliente</PageTitle>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold text-yellow1">Área do cliente</h1>
        {user && !user.mustChange && (
          <button type="button" className={linkButton} onClick={() => setChanging(!changing)}>
            {changing ? "Voltar" : "Trocar a senha"}
          </button>
        )}
      </div>
      {loading ? (
        <p role="status">Carregando...</p>
      ) : !user ? (
        <SignInForm help="Cliente: no primeiro acesso, a senha é a sua data de nascimento, só com números (exemplo: 05081990)." />
      ) : user.mustChange || changing ? (
        <ChangePasswordForm onDone={() => setChanging(false)} />
      ) : (
        <MyContracts />
      )}
    </div>
  );
}
