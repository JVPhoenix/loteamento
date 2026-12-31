import { Card, linkButton, money, PageTitle } from "@/components/ui";
import { useClientsData } from "@/context/ClientsDataContext";
import { useLotesData } from "@/context/LotesDataContext";
import { ClientsDataInterface, LotesStatus, PageSelector } from "@/types";
import { clientStatus } from "@/utils/client";
import { nextInstallment, overdueAmount, overdueInstallments } from "@/utils/contract";
import Link from "next/link";
import { ReactNode } from "react";

const UPCOMING_DAYS = 15;

const Item = ({ href, title, detail, value }: { href: string; title: string; detail: string; value?: string }) => (
  <li className="border-b border-line last:border-0">
    <Link href={href} className="flex items-center justify-between gap-4 py-3 hover:text-white">
      <span className="min-w-0">
        <b className="block truncate">{title}</b>
        <span className="text-sm text-gray-300">{detail}</span>
      </span>
      {value && <b className="whitespace-nowrap">{value}</b>}
    </Link>
  </li>
);

const List = ({ empty, children }: { empty: string; children: ReactNode[] }) =>
  children.length ? <ul className="max-h-[28rem] overflow-y-auto">{children}</ul> : <p>{empty}</p>;

const clientLink = (client: ClientsDataInterface) => `${PageSelector.AdminClients}?cliente=${client.id}`;

export default function AdminHome() {
  const { clientsData, failed } = useClientsData();
  const { lotesData } = useLotesData();

  if (!clientsData || !lotesData) {
    return (
      <p className="p-6" role="status">
        {failed ? "Não foi possível carregar os dados. Atualize a página para tentar de novo." : "Carregando..."}
      </p>
    );
  }

  const withStatus = clientsData.map((client) => ({ client, status: clientStatus(client) }));
  const count = (status: string) => withStatus.filter((item) => item.status === status).length;

  const overdue = withStatus
    .filter(({ status }) => status === "atrasado")
    .map(({ client }) => ({ client, amount: overdueAmount(client), installments: overdueInstallments(client) }))
    .sort((a, b) => b.installments - a.installments || b.amount - a.amount);

  const limit = new Date();
  limit.setDate(limit.getDate() + UPCOMING_DAYS);
  const upcoming = withStatus
    .filter(({ status }) => status === "atrasado" || status === "regular")
    .flatMap(({ client }) => {
      const next = nextInstallment(client);
      return next && next.dueDate <= limit ? [{ client, ...next }] : [];
    })
    .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());

  const reservations = lotesData
    .filter((lote) => lote.situation === LotesStatus.Blocked)
    .sort((a, b) => (a.reservedDate ?? "").localeCompare(b.reservedDate ?? ""));

  const totals = [
    { label: "Total atrasado", value: money(overdue.reduce((total, { amount }) => total + amount, 0)) },
    { label: "Clientes atrasados", value: overdue.length },
    { label: "Clientes em dia", value: count("regular") },
    { label: "Lotes livres", value: lotesData.filter((lote) => lote.situation === LotesStatus.Free).length },
  ];

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 p-4 md:p-6">
      <PageTitle>Dashboard</PageTitle>
      <h1 className="text-3xl font-bold text-yellow1">Dashboard</h1>

      <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {totals.map(({ label, value }) => (
          <div key={label} className="flex flex-col-reverse justify-end rounded-xl border border-line bg-surface p-4">
            <dt className="text-sm text-gray-300">{label}</dt>
            <dd className="text-xl font-bold md:text-2xl">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="grid items-start gap-4 xl:grid-cols-3">
        <Card title="Atrasados">
          <List empty="Ninguém está atrasado.">
            {overdue.map(({ client, amount, installments }) => (
              <Item
                key={client.id}
                href={clientLink(client)}
                title={client.name}
                detail={`${installments} ${installments === 1 ? "parcela" : "parcelas"} · ${client.lote}`}
                value={money(amount)}
              />
            ))}
          </List>
          {count("especial") > 0 && (
            <p className="text-sm">
              {count("especial")} contratos especiais ainda sem regras não entram nesta conta.{" "}
              <Link className={linkButton} href={`${PageSelector.AdminClients}?situacao=especial`}>
                Ver
              </Link>
            </p>
          )}
        </Card>

        <Card title={`Vencem em até ${UPCOMING_DAYS} dias`}>
          <List empty="Nenhuma parcela vence nesses dias.">
            {upcoming.map(({ client, amount, dueDate, number }) => (
              <Item
                key={client.id}
                href={clientLink(client)}
                title={client.name}
                detail={`${dueDate.toLocaleDateString("pt-BR")} · ${number}ª parcela`}
                value={money(amount)}
              />
            ))}
          </List>
        </Card>

        <Card title="Reservas">
          <List empty="Nenhum lote reservado.">
            {reservations.map((lote) => (
              <Item
                key={lote.id}
                href={`${PageSelector.AdminLotes}?lote=${lote.id}`}
                title={lote.reservedFor || "Sem nome"}
                detail={`${lote.label} · ${lote.phase}ª etapa${
                  lote.reservedDate ? ` · desde ${new Date(lote.reservedDate).toLocaleDateString("pt-BR")}` : ""
                }`}
              />
            ))}
          </List>
        </Card>
      </div>
    </div>
  );
}
