import { Card, Field, inputStyle, money, Row, secondaryButton } from "@/components/ui";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { monthTitle, PeriodTotals, sumOf } from "@/utils/dashboard";

const percent = (value: number) =>
  value.toLocaleString("pt-BR", { style: "percent", maximumFractionDigits: 0 });

function comparison(value: number, before: number, month: string) {
  const name = monthTitle(month).toLowerCase();
  const difference = value - before;
  if (Math.abs(difference) < 0.005) return `Igual a ${name}`;
  const share = before > 0 ? ` (${percent(Math.abs(difference) / before)})` : "";
  return `${money(Math.abs(difference))} ${difference > 0 ? "a mais" : "a menos"}${share} que em ${name}`;
}

interface MonthSummaryProps {
  months: PeriodTotals[]; // até o mês atual
  thisMonth: string;
  month: string;
  setMonth: (month: string) => void;
  costs?: (period: string) => number; // sem ela, mostra só o que entrou
}

// Os números de um mês só
export function MonthSummary({ months, thisMonth, month, setMonth, costs }: MonthSummaryProps) {
  const index = Math.max(
    0,
    months.findIndex(({ period }) => period === month),
  );
  const current = months[index];
  const before = months[index - 1];
  const income = (item: PeriodTotals) => sumOf([item], "installments", "entrances");
  const result = (item: PeriodTotals) => income(item) - (costs?.(item.period) ?? 0);
  const total = result(current);
  const cost = costs?.(current.period) ?? 0;
  const isThisMonth = current.period === thisMonth;

  return (
    <Card title="Resumo do mês">
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-full sm:w-64">
          <Field label="Mês">
            <select className={inputStyle} value={current.period} onChange={(e) => setMonth(e.target.value)}>
              {[...months].reverse().map(({ period }) => (
                <option key={period} value={period}>
                  {monthTitle(period)}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <button
          type="button"
          className={secondaryButton}
          disabled={!before}
          onClick={() => setMonth(before.period)}
        >
          <ChevronLeft size={18} /> Anterior
        </button>
        <button
          type="button"
          className={secondaryButton}
          disabled={isThisMonth}
          onClick={() => setMonth(months[index + 1].period)}
        >
          Próximo <ChevronRight size={18} />
        </button>
      </div>

      <div className="grid gap-x-10 gap-y-6 lg:grid-cols-3">
        <div aria-live="polite">
          <p className="text-gray-300">
            {costs ? "Lucro" : "Entrou"} {isThisMonth && "até hoje "}em {monthTitle(current.period).toLowerCase()}
          </p>
          <p key={current.period} className="animate-appear text-4xl font-bold">
            {money(total)}
          </p>
          {before && (
            <p className="mt-1 text-sm text-gray-300">
              {comparison(total, result(before), before.period)}
            </p>
          )}
          {costs && !cost && <p className="mt-1 text-sm text-gray-300">Nenhum custo lançado neste mês.</p>}
        </div>
        <div>
          <h3 className="font-bold">{costs ? "Entrou e saiu" : "O que entrou"}</h3>
          <dl>
            <Row label="Parcelas">{money(current.installments)}</Row>
            <Row label="Entradas e à vista">{money(current.entrances)}</Row>
            {costs && <Row label="Custos">{money(-cost || 0)}</Row>}
          </dl>
        </div>
        <div>
          <h3 className="font-bold">Parcelas que vencem neste mês</h3>
          <dl>
            <Row label="Pagas">{money(current.paid)}</Row>
            <Row label="Em aberto">{money(current.open)}</Row>
            {isThisMonth && <Row label="Ainda vão vencer">{money(current.upcoming)}</Row>}
          </dl>
        </div>
      </div>
    </Card>
  );
}
