import {
  Card,
  Disclosure,
  ErrorBox,
  Field,
  inputStyle,
  PageTitle,
  primaryButton,
  Row,
  secondaryButton,
} from "@/components/ui";
import { Busy, Loading } from "@/components/Loading";
import { useClientsData } from "@/context/ClientsDataContext";
import { ClientsDataInterface, PageSelector } from "@/types";
import {
  ContractForm,
  ContractTemplate,
  paymentTerms,
  shortDate,
  totalArea,
} from "@/utils/contractDocument";
import { FileDown, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/router";
import { useState } from "react";

const today = () => {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
};
const terms = (date: string) => `com vencimento em ${shortDate(date)}`;

async function loadTemplate(phase: number): Promise<ContractTemplate> {
  const response = await fetch(`/api/contrato?etapa=${phase}`);
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.message || "Não foi possível carregar o modelo do contrato");
  return data;
}

async function loadFont(name: string): Promise<ArrayBuffer> {
  const response = await fetch(`/contrato/${name}.ttf`);
  if (!response.ok) throw new Error("Não foi possível carregar as letras do contrato");
  return response.arrayBuffer();
}

function save(bytes: Uint8Array, name: string) {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function ContractPage({ client }: { client: ClientsDataInterface }) {
  const [form, setForm] = useState<ContractForm>(() => ({
    date: today(),
    street: client.details?.street ?? "",
    area: totalArea(client.dimension, client.lote),
    nationality: client.details?.nationality ?? "brasileiro(a)",
    job: client.details?.job ?? "",
    document: client.details?.document ?? "",
    entranceTerms: terms(today()),
    secondName: client.details?.secondName ?? "",
    secondDetails: client.details?.secondDetails ?? "",
  }));
  const { saveClient } = useClientsData();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const change = (values: Partial<ContractForm>) => setForm((state) => ({ ...state, ...values }));
  const input = (key: keyof ContractForm, placeholder = "") => (
    <input
      className={inputStyle}
      placeholder={placeholder}
      value={form[key]}
      onChange={(e) => change({ [key]: e.target.value })}
    />
  );

  const missing = [
    !form.street.trim() && "rua do lote",
    !form.area.trim() && "área",
    !form.job.trim() && "profissão",
    !form.nationality.trim() && "nacionalidade",
    !form.entranceTerms.trim() && "forma de pagamento",
    form.secondName.trim() && !form.secondDetails.trim() && "dados do 2º comprador",
  ].filter(Boolean);

  const download = async () => {
    setBusy(true);
    setError("");
    try {
      // O gerador de PDF é grande e só é carregado aqui
      const [template, regular, bold, serif, { createContractPdf }] = await Promise.all([
        loadTemplate(client.phase),
        loadFont("arimo"),
        loadFont("arimo-bold"),
        loadFont("tinos"),
        import("@/utils/contractPdf"),
      ]);
      const pdf = await createContractPdf(template, client, form, { regular, bold, serif });
      const { nationality, job, document, street, secondName, secondDetails } = form;
      const details = { nationality, job, document, street, secondName, secondDetails };
      const failure = await saveClient({ id: client.id, details });
      save(pdf, `Contrato ${client.contractNumber}.pdf`);
      if (failure) setError(`O PDF foi gerado, mas os dados não ficaram salvos no cadastro: ${failure}`);
    } catch (failure) {
      console.error(failure);
      setError(failure instanceof Error && failure.message ? failure.message : "Não foi possível gerar o contrato");
    }
    setBusy(false);
  };

  return (
    <>
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <div className="flex flex-col gap-4">
          <Card title="Lote e assinatura">
            <Field label="Rua do lote">{input("street", "Rua Projetada 2")}</Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Área total em m²">{input("area", "300")}</Field>
              <Field label="Data do contrato">
                <input
                  type="date"
                  className={inputStyle}
                  value={form.date}
                  onChange={(e) =>
                    change({
                      date: e.target.value,
                      // Acompanha a data enquanto o texto não for mudado à mão
                      ...(form.entranceTerms === terms(form.date) && { entranceTerms: terms(e.target.value) }),
                    })
                  }
                />
              </Field>
            </div>
          </Card>
          <Card title="Comprador">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nacionalidade">{input("nationality")}</Field>
              <Field label="Profissão">{input("job", "autônomo(a)")}</Field>
            </div>
            <Field label="RG ou CNH (opcional)">{input("document", "RG 0000000 SSP/PI")}</Field>
            <Disclosure label="Há um segundo comprador" open={!!client.details?.secondName}>
              <div className="flex flex-col gap-4">
                <Field label="Nome completo do 2º comprador">{input("secondName")}</Field>
                <Field label="Dados do 2º comprador">
                  <textarea
                    className={inputStyle}
                    rows={3}
                    placeholder="nascido(a) em 00/00/0000, brasileiro(a), profissão, CPF, endereço e telefone"
                    value={form.secondDetails}
                    onChange={(e) => change({ secondDetails: e.target.value })}
                  />
                </Field>
              </div>
            </Disclosure>
          </Card>
        </div>

        <Card title="Pagamento">
          <Field label={client.plan === 0 ? "Como o valor é pago" : "Como a entrada é paga"}>
            <textarea
              className={inputStyle}
              rows={2}
              value={form.entranceTerms}
              onChange={(e) => change({ entranceTerms: e.target.value })}
            />
          </Field>
          <p className="text-sm text-gray-300">Assim vai sair no contrato:</p>
          <ol className="flex list-[lower-alpha] flex-col gap-3 rounded-lg bg-paper p-4 pl-8 text-sm">
            {paymentTerms(client, form.entranceTerms).items.map((item) => (
              <li key={item}>{item.replaceAll("**", "")}</li>
            ))}
          </ol>
          <dl>
            <Row label="Comprador">{client.name}</Row>
            <Row label="Lote">{client.lote}</Row>
            <Row label="Etapa">{client.phase}ª</Row>
          </dl>
        </Card>
      </div>

      {missing.length > 0 && (
        <p>
          Falta preencher: <b>{missing.join(", ")}</b>. Se gerar assim, sai uma linha em branco para completar à caneta.
        </p>
      )}
      <p className="text-sm text-gray-300">
        Ao baixar, a rua e os dados do comprador ficam salvos no cadastro. Leia o contrato antes de assinar.
      </p>
      {error && <ErrorBox>{error}</ErrorBox>}
      <div className="grid gap-3 sm:flex sm:flex-wrap">
        <button type="button" className={primaryButton} disabled={busy} onClick={download}>
          {!busy && <FileDown size={18} />}
          {busy ? <Busy>Gerando</Busy> : "Baixar contrato em PDF"}
        </button>
        <Link className={secondaryButton} href={PageSelector.AdminClients}>
          <Users size={18} /> Ver clientes
        </Link>
      </div>
    </>
  );
}

export default function AdminContract() {
  const { clientsData } = useClientsData();
  const { query } = useRouter();
  const client = clientsData?.find(({ id }) => id === query.id);

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 p-4 md:p-6">
      <PageTitle>Gerar contrato</PageTitle>
      <h1 className="text-3xl font-bold text-yellow1">
        {client ? `Contrato ${client.contractNumber}` : "Gerar contrato"}
      </h1>
      {client ? (
        <ContractPage key={client.id} client={client} />
      ) : !clientsData ? (
        <Loading />
      ) : (
        <>
          <p>Contrato não encontrado.</p>
          <Link className={`${secondaryButton} self-start`} href={PageSelector.AdminClients}>
            <Users size={18} /> Escolher um cliente
          </Link>
        </>
      )}
    </div>
  );
}
