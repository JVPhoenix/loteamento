import ClientDetails from "@/components/clients/ClientDetails";
import { StatusBadge } from "@/components/clients/ContractView";
import { Field, iconButton, inputStyle, money, PageTitle, smallButton } from "@/components/ui";
import { useClientsData } from "@/context/ClientsDataContext";
import { useSession } from "@/context/SessionContext";
import { PageSelector } from "@/types";
import { chargeLink } from "@/utils/charge";
import { ClientStatus, clientStatus, searchable, statusLabels } from "@/utils/client";
import { overdueAmount, overdueInstallments } from "@/utils/contract";
import { ArrowLeft, ChevronRight, MessageCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/router";
import { useState } from "react";

const statuses = Object.keys(statusLabels) as ClientStatus[];

export default function AdminClients() {
  const { clientsData, failed } = useClientsData();
  const { isManager } = useSession();
  const { query, replace } = useRouter();
  const [search, setSearch] = useState("");
  const [phase, setPhase] = useState("");

  // Ficam no endereço, para o botão voltar do navegador funcionar
  const situation = statuses.find((status) => status === query.situacao) ?? "";
  const filter = situation ? `?situacao=${situation}` : "";
  const selected = clientsData?.find(({ id }) => id === query.cliente);

  if (selected) {
    return (
      <div key={selected.id} className="mx-auto flex w-full max-w-5xl animate-page flex-col gap-4 p-4 md:p-6">
        <PageTitle>Contrato</PageTitle>
        <Link className={`${smallButton} self-start`} href={`${PageSelector.AdminClients}${filter}`}>
          <ArrowLeft size={16} /> Voltar para a lista
        </Link>
        <ClientDetails key={selected.id} client={selected} />
      </div>
    );
  }

  const words = searchable(search).split(" ");
  const clients = (clientsData ?? [])
    .map((client) => ({ client, status: clientStatus(client) }))
    .filter(({ client, status }) => {
      // Sem filtro, os desistentes só aparecem quando a busca encontra
      if (situation ? status !== situation : status === "desistente" && !search) return false;
      if (phase && client.phase !== Number(phase)) return false;
      const text = searchable(`${client.name} ${client.lote} ${client.contractNumber} ${client.cpf}`);
      return words.every((word) => text.includes(word));
    })
    .sort((a, b) => a.client.name.localeCompare(b.client.name, "pt-BR"));

  return (
    <div key="lista" className="mx-auto flex w-full max-w-7xl animate-page flex-col gap-4 p-4 md:p-6">
      <PageTitle>Clientes</PageTitle>
      <h1 className="text-3xl font-bold text-yellow1">Clientes</h1>

      <div className="grid gap-4 md:grid-cols-[2fr_1fr_1fr]">
        <Field label="Nome, lote, contrato ou CPF">
          <input type="search" className={inputStyle} value={search} onChange={(e) => setSearch(e.target.value)} />
        </Field>
        <Field label="Situação">
          <select
            className={inputStyle}
            value={situation}
            onChange={(e) =>
              replace(`${PageSelector.AdminClients}${e.target.value && `?situacao=${e.target.value}`}`, undefined, {
                shallow: true,
              })
            }
          >
            <option value="">Todos os ativos</option>
            {statuses.map((status) => (
              <option key={status} value={status}>
                {statusLabels[status]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Etapa">
          <select className={inputStyle} value={phase} onChange={(e) => setPhase(e.target.value)}>
            <option value="">Todas</option>
            <option value="1">1ª etapa</option>
            <option value="2">2ª etapa</option>
          </select>
        </Field>
      </div>

      <p role="status">
        {clientsData
          ? `${clients.length} ${clients.length === 1 ? "contrato" : "contratos"}`
          : failed
          ? "Não foi possível carregar os clientes. Atualize a página para tentar de novo."
          : ""}
      </p>

      <ul className="overflow-hidden rounded-xl border border-line bg-surface empty:hidden">
        {clients.map(({ client, status }) => {
          const overdue = status === "atrasado" ? overdueInstallments(client) : 0;
          const charge = isManager && chargeLink(client);
          return (
            <li key={client.id} className="flex items-center border-b border-line last:border-0 hover:bg-paper">
              <Link
                href={`${PageSelector.AdminClients}?cliente=${client.id}${situation && `&situacao=${situation}`}`}
                className="flex min-w-0 flex-1 items-center justify-between gap-4 p-4"
              >
                <span className="min-w-0 flex-1">
                  <b className="block font-semibold">{client.name}</b>
                  <span className="text-sm text-gray-300">
                    {client.lote} · {client.phase}ª etapa · {client.contractNumber}
                  </span>
                  {overdue > 0 && (
                    <span className="block text-sm">
                      {overdue} {overdue === 1 ? "parcela" : "parcelas"} · {money(overdueAmount(client))} em atraso
                    </span>
                  )}
                </span>
                <StatusBadge status={status} />
                <ChevronRight size={18} aria-hidden="true" className="hidden shrink-0 text-gray-400 sm:block" />
              </Link>
              {charge && (
                <a
                  className={`${iconButton} mr-4`}
                  href={charge}
                  target="_blank"
                  rel="noreferrer"
                  title="Cobrar pelo WhatsApp"
                  aria-label={`Cobrar ${client.name} pelo WhatsApp`}
                >
                  <MessageCircle size={18} />
                </a>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
