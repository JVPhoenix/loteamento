import { money } from "@/components/ui";
import { KeyboardEvent, useState } from "react";
import { twMerge } from "tailwind-merge";

export interface Series {
  label: string;
  color: string; // classe do Tailwind
}

export interface Column {
  label: string; // "jan"
  short?: string; // "J", para o celular
  sublabel?: string; // "2026"
  title: string; // "Janeiro de 2026"
  values: number[]; // na ordem das séries
}

const compact = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });

const total = ({ values }: Column) => values.reduce((sum, value) => sum + value, 0);

// Topo da escala: um número redondo, com a metade também redonda
function niceMax(value: number) {
  if (value <= 0) return 1000;
  const unit = 10 ** Math.floor(Math.log10(value));
  return unit * ([1, 2, 4, 5, 6, 8, 10].find((step) => step * unit >= value) ?? 10);
}

interface ColumnChartProps {
  name: string;
  series: Series[];
  columns: Column[];
  initial?: number; // coluna mostrada ao abrir. Sem ela, a última
  selected?: number; // coluna fixada por quem usa o gráfico
  onSelect?: (index: number) => void;
}

// Colunas empilhadas. Passar o mouse mostra os valores da coluna, e o clique, o toque ou as setas
// fixam. Eles ficam escritos em cima do gráfico, e a tabela mostra todos.
export function ColumnChart({
  name,
  series,
  columns,
  initial = columns.length - 1,
  selected,
  onSelect,
}: ColumnChartProps) {
  const [chosen, setChosen] = useState(initial);
  const [hovered, setHovered] = useState<number | null>(null);
  const fixed = selected ?? chosen;
  const active = Math.min(hovered ?? fixed, columns.length - 1);
  const column = columns[active];
  if (!column) return <p>Sem valores neste período.</p>;

  const max = niceMax(Math.max(...columns.map(total)));
  const single = series.length === 1;

  const choose = (index: number) => {
    setHovered(null);
    setChosen(index);
    onSelect?.(index);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const next = { ArrowLeft: fixed - 1, ArrowRight: fixed + 1, Home: 0, End: columns.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    choose(Math.max(0, Math.min(columns.length - 1, next)));
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-sm text-gray-300">{column.title}</p>
        <p className="text-2xl font-bold">{money(total(column))}</p>
        {!single && (
          <ul className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            {series.map(({ label, color }, i) => (
              <li key={label} className="flex items-center gap-2">
                <span aria-hidden className={twMerge("h-3 w-3 rounded-sm", color)} />
                <span className="text-gray-300">{label}</span>
                <b>{money(column.values[i])}</b>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex gap-2">
        <div aria-hidden className="flex h-48 flex-col justify-between text-right text-xs tabular-nums text-gray-300">
          {[max, max / 2, 0].map((tick) => (
            <span key={tick} className="-my-2 whitespace-nowrap">
              {compact.format(tick)}
            </span>
          ))}
        </div>
        <div
          role="slider"
          tabIndex={0}
          aria-label={`${name}: escolha com as setas`}
          aria-valuemin={1}
          aria-valuemax={columns.length}
          aria-valuenow={active + 1}
          aria-valuetext={`${column.title}: ${money(total(column))}`}
          onKeyDown={onKeyDown}
          className="relative min-w-0 flex-1 rounded"
        >
          <div aria-hidden className="absolute inset-x-0 top-0 flex h-48 flex-col justify-between">
            {[0, 1, 2].map((line) => (
              <span key={line} className="h-px bg-line" />
            ))}
          </div>
          <div aria-hidden className="relative flex" onPointerLeave={() => setHovered(null)}>
            {columns.map((item, i) => (
              <div
                key={item.title}
                className="flex min-w-0 flex-1 cursor-pointer flex-col items-center"
                onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(i)}
                onClick={() => choose(i)}
              >
                <div
                  className={twMerge(
                    "h-48 w-full rounded-t transition-colors",
                    i === active && "bg-white/10",
                    i === fixed && "bg-white/20",
                  )}
                >
                  {/* As colunas crescem da esquerda para a direita */}
                  <div
                    className="flex h-full origin-bottom animate-growUp flex-col-reverse items-center gap-0.5"
                    style={{ animationDelay: `${i * 25}ms` }}
                  >
                  {item.values.map(
                    (value, s) =>
                      value > 0 && (
                        <span
                          key={series[s].label}
                          className={twMerge("w-3/5 max-w-6 last:rounded-t", series[s].color)}
                          style={{ height: `${(value / max) * 100}%` }}
                        />
                      ),
                  )}
                  </div>
                </div>
                <span className={twMerge("mt-1 text-xs text-gray-300", i === active && "font-bold text-white")}>
                  {item.short ? (
                    <>
                      <span className="sm:hidden">{item.short}</span>
                      <span className="hidden sm:inline">{item.label}</span>
                    </>
                  ) : (
                    item.label
                  )}
                </span>
                <span className="h-4 text-xs text-gray-300">{item.sublabel}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <details>
        <summary className="w-fit cursor-pointer py-2 text-sm font-bold text-yellow1 hover:text-white">
          Ver em tabela
        </summary>
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm tabular-nums">
            <caption className="sr-only">{name}</caption>
            <thead>
              <tr className="border-b border-line text-gray-300">
                <th scope="col" className="py-2 pr-3 text-left">
                  Período
                </th>
                {series.map(({ label }) => (
                  <th key={label} scope="col" className="py-2 pl-3">
                    {label}
                  </th>
                ))}
                {!single && (
                  <th scope="col" className="py-2 pl-3">
                    Total
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {columns.map((item) => (
                <tr key={item.title} className="border-b border-line last:border-0">
                  <th scope="row" className="py-2 pr-3 text-left font-normal">
                    {item.title}
                  </th>
                  {item.values.map((value, i) => (
                    <td key={series[i].label} className="whitespace-nowrap py-2 pl-3">
                      {money(value)}
                    </td>
                  ))}
                  {!single && <td className="whitespace-nowrap py-2 pl-3 font-bold">{money(total(item))}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
