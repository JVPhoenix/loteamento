import { Column, ColumnChart } from "@/components/dashboard/ColumnChart";
import { MonthSummary } from "@/components/dashboard/MonthSummary";
import { OverdueByAge } from "@/components/dashboard/OverdueByAge";
import { Card, Field, inputStyle, money, PageTitle, primaryButton, secondaryButton, smallButton } from "@/components/ui";
import { useClientsData } from "@/context/ClientsDataContext";
import { useExpensesData } from "@/context/ExpensesDataContext";
import { useLotesData } from "@/context/LotesDataContext";
import { useSession } from "@/context/SessionContext";
import { ClientsDataInterface, LotesStatus, PageSelector } from "@/types";
import { clientStatus } from "@/utils/client";
import { debtBalance, nextInstallment, overdueAmount, overdueInstallments } from "@/utils/contract";
import {
  addMonths,
  monthlyTotals,
  monthName,
  monthOf,
  monthTitle,
  overdueByAge,
  PeriodTotals,
  sumOf,
  yearlyTotals,
} from "@/utils/dashboard";
import { costsIn, expenseMonth } from "@/utils/expense";
import { Plus, RotateCcw } from "lucide-react";
import Link from "next/link";
import { ReactNode, useMemo, useState } from "react";

const UPCOMING_DAYS = 15;
const LAST_12 = "12";
const ALL_YEARS = "anos";

const received = [
  { label: "Parcelas", color: "bg-chartBlue" },
  { label: "Entradas e à vista", color: "bg-chartOrange" },
];
const byDueDate = [
  { label: "Pagas", color: "bg-chartBlue" },
  { label: "Em aberto", color: "bg-chartRed" },
];
const profit = [{ label: "Lucro", color: "bg-chartBlue" }];
const forecast = [{ label: "A receber", color: "bg-chartBlue" }];

// Colunas de meses ("aaaa-mm") ou de anos ("aaaa")
const toColumns = (
  list: PeriodTotals[],
  values: (item: PeriodTotals) => number[],
  details?: (item: PeriodTotals) => Column["details"],
): Column[] =>
  list.map((item, i) => {
    const { period } = item;
    const numbers = { values: values(item), details: details?.(item) };
    if (period.length === 4) return { label: period, title: period, ...numbers };
    return {
      label: monthName(period, { month: "short" }).replace(".", ""),
      short: monthName(period, { month: "narrow" }),
      sublabel: i === 0 || period.endsWith("-01") ? period.slice(0, 4) : undefined,
      title: monthTitle(period),
      ...numbers,
    };
  });

const percent = (part: number, whole: number) =>
  (whole ? part / whole : 0).toLocaleString("pt-BR", { style: "percent", maximumFractionDigits: 1 });

const Item = ({ href, title, detail, value }: { href: string; title: string; detail: string; value?: string }) => (
  <li className="border-b border-line last:border-0">
    <Link href={href} className="-mx-2 flex items-center justify-between gap-4 rounded-lg px-2 py-3 hover:bg-paper">
      <span className="min-w-0">
        <b className="block truncate">{title}</b>
        <span className="text-sm text-gray-300">{detail}</span>
      </span>
      {value && <b className="whitespace-nowrap">{value}</b>}
    </Link>
  </li>
);

const List = ({ empty, children }: { empty: string; children: ReactNode[] }) =>
  children.length ? <ul className="-mx-2 max-h-[28rem] overflow-y-auto px-2">{children}</ul> : <p>{empty}</p>;

const clientLink = (client: ClientsDataInterface) => `${PageSelector.AdminClients}?cliente=${client.id}`;

export default function AdminHome() {
  const { clientsData, reloadClients } = useClientsData();
  const { lotesData, reloadLotes } = useLotesData();
  const [range, setRange] = useState(LAST_12);
  const [month, setMonth] = useState(() => addMonths(monthOf(new Date()), -1));
  const { expenses } = useExpensesData();
  const { isManager } = useSession();
  const months = useMemo(
    () => monthlyTotals(clientsData ?? [], new Date(), expenses?.map(expenseMonth)),
    [clientsData, expenses],
  );

  if (!clientsData || !lotesData) {
    return (
      <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
        <p>Não foi possível carregar os dados. Confira a internet.</p>
        <button
          type="button"
          className={primaryButton}
          onClick={() => {
            reloadClients();
            reloadLotes();
          }}
        >
          <RotateCcw size={18} /> Tentar de novo
        </button>
      </div>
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

  const thisMonth = monthOf(new Date());
  const past = months.filter(({ period }) => period <= thisMonth);
  const future = months.filter(({ period }) => period > thisMonth && period <= addMonths(thisMonth, 12));
  const years = [...new Set(past.map(({ period }) => period.slice(0, 4)))].reverse();
  const shown =
    range === LAST_12 ? past.slice(-12) : range === ALL_YEARS ? yearlyTotals(past) : past.filter(({ period }) => period.startsWith(range));

  // O mês escolhido é o mesmo no resumo e nos dois primeiros gráficos
  const position = shown.findIndex(({ period }) => period === month);
  const monthChoice =
    range === ALL_YEARS
      ? {}
      : { selected: position < 0 ? shown.length - 1 : position, onSelect: (i: number) => setMonth(shown[i].period) };

  const [previous, current] = [addMonths(thisMonth, -1), thisMonth].map((month) =>
    past.filter(({ period }) => period === month),
  );
  // Sem nenhum custo lançado, o que entrou não é chamado de lucro
  const costs = expenses?.length ? (period: string) => costsIn(expenses, period) : undefined;
  const income = (item: PeriodTotals) => item.installments + item.entrances;
  const shownIncome = sumOf(shown, "installments", "entrances");
  const shownCosts = costs ? shown.reduce((total, { period }) => total + costs(period), 0) : 0;

  const nameOf = (month: string) => monthName(month, { month: "long" });
  const totalOverdue = overdue.reduce((total, { amount }) => total + amount, 0);
  const debt = withStatus
    .filter(({ status }) => status === "atrasado" || status === "regular")
    .reduce((total, { client }) => total + debtBalance(client), 0);

  const amounts = [
    {
      label: `Recebido em ${nameOf(thisMonth)}`,
      value: sumOf(current, "installments", "entrances"),
      detail: `Em ${nameOf(previous[0]?.period ?? addMonths(thisMonth, -1))}: ${money(sumOf(previous, "installments", "entrances"))}`,
    },
    {
      label: `Ainda vence em ${nameOf(thisMonth)}`,
      value: sumOf(current, "upcoming"),
      detail: "Parcelas que faltam vencer até o fim do mês",
    },
    {
      label: "Total atrasado",
      value: totalOverdue,
      detail: `${percent(totalOverdue, sumOf(past, "paid", "open"))} de tudo o que já venceu`,
    },
    { label: "Saldo devedor dos contratos", value: debt, detail: "Tudo o que falta pagar, sem os reajustes futuros" },
  ];
  const counts = [
    { label: "Clientes em dia", value: count("regular") },
    { label: "Clientes atrasados", value: overdue.length },
    { label: "Contratos quitados", value: count("quitado") },
    { label: "Lotes livres", value: lotesData.filter((lote) => lote.situation === LotesStatus.Free).length },
  ];

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 p-4 md:p-6">
      <PageTitle>Dashboard</PageTitle>
      <h1 className="text-3xl font-bold text-yellow1">Dashboard</h1>

      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {amounts.map(({ label, value, detail }) => (
          <div key={label} className="rounded-xl border border-line bg-surface p-4">
            <dt className="text-sm text-gray-300">{label}</dt>
            <dd className="mt-1 text-2xl font-bold">{money(value)}</dd>
            <dd className="mt-1 text-sm text-gray-300">{detail}</dd>
          </div>
        ))}
      </dl>
      <dl className="grid grid-cols-2 gap-x-6 rounded-xl border border-line bg-surface px-4 py-2 xl:grid-cols-4">
        {counts.map(({ label, value }) => (
          <div key={label} className="flex items-baseline justify-between gap-3 py-2">
            <dt className="text-sm text-gray-300">{label}</dt>
            <dd className="text-xl font-bold">{value}</dd>
          </div>
        ))}
      </dl>

      <MonthSummary months={past} thisMonth={thisMonth} month={month} setMonth={setMonth} costs={costs} />

      <div className="mt-4 w-full sm:w-64">
        <Field label="Período dos gráficos">
          <select className={inputStyle} value={range} onChange={(e) => setRange(e.target.value)}>
            <option value={LAST_12}>Últimos 12 meses</option>
            {years.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
            <option value={ALL_YEARS}>Todos os anos</option>
          </select>
        </Field>
      </div>
      {range !== ALL_YEARS && (
        <p className="text-sm text-gray-300">Clique em um mês do gráfico para fixar os valores dele.</p>
      )}

      {costs && (
        <Card title="Lucro">
          <p className="text-sm text-gray-300">
            No período, entrou {money(shownIncome)} e saiu {money(shownCosts)}. Lucro:{" "}
            <b className="text-white">{money(shownIncome - shownCosts)}</b>.
          </p>
          <ColumnChart
            key={range}
            name="Lucro"
            series={profit}
            columns={toColumns(
              shown,
              (item) => [income(item) - costs(item.period)],
              (item) => [
                { label: "Entrou", value: income(item) },
                { label: "Custos", value: costs(item.period) },
              ],
            )}
            {...monthChoice}
          />
        </Card>
      )}
      {isManager && !costs && (
        <Card title="Lucro">
          <p>
            {expenses
              ? "Lance os custos do loteamento para ver aqui o lucro de cada mês."
              : "Não foi possível carregar os custos. Atualize a página para tentar de novo."}
          </p>
          {expenses && (
            <Link className={`${secondaryButton} self-start`} href={PageSelector.AdminExpenses}>
              <Plus size={18} /> Lançar custos
            </Link>
          )}
        </Card>
      )}

      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="Quanto entrou">
          <p className="text-sm text-gray-300">
            No período: <b className="text-white">{money(shownIncome)}</b>. Média:{" "}
            <b className="text-white">{money(shownIncome / (shown.length || 1))}</b> por{" "}
            {range === ALL_YEARS ? "ano" : "mês"}.
          </p>
          <ColumnChart
            key={range}
            name="Quanto entrou"
            series={received}
            columns={toColumns(shown, (item) => [item.installments, item.entrances])}
            {...monthChoice}
          />
          <p className="text-sm text-gray-300">
            Nos pagamentos lançados só com a data, vale o valor da parcela no contrato. As entradas contam no mês da
            data-base.
          </p>
        </Card>

        <Card title="Pago e em aberto, pelo vencimento">
          <p className="text-sm text-gray-300">
            Do que venceu no período, <b className="text-white">{money(sumOf(shown, "open"))}</b> ainda não foi pago (
            {percent(sumOf(shown, "open"), sumOf(shown, "paid", "open"))}).
          </p>
          <ColumnChart
            key={range}
            name="Pago e em aberto, pelo vencimento"
            series={byDueDate}
            columns={toColumns(shown, (item) => [item.paid, item.open])}
            {...monthChoice}
          />
          <p className="text-sm text-gray-300">Não inclui os contratos encerrados.</p>
        </Card>

        <Card title="Previsão dos próximos 12 meses">
          <p className="text-sm text-gray-300">
            Se todos pagarem em dia: <b className="text-white">{money(sumOf(future, "upcoming"))}</b>, já com os
            reajustes.
          </p>
          <ColumnChart
            name="Previsão dos próximos 12 meses"
            series={forecast}
            columns={toColumns(future, (item) => [item.upcoming])}
            initial={0}
          />
        </Card>

        <Card title="Há quanto tempo estão atrasados">
          <p className="text-sm text-gray-300">Pela parcela mais antiga em aberto de cada contrato.</p>
          <OverdueByAge groups={overdueByAge(overdue)} />
        </Card>
      </div>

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
            <div className="flex items-center justify-between gap-4 text-sm">
              <p>{count("especial")} contratos especiais ainda sem regras não entram nesta conta.</p>
              <Link className={smallButton} href={`${PageSelector.AdminClients}?situacao=especial`}>
                Ver<span className="sr-only"> os contratos especiais</span>
              </Link>
            </div>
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
