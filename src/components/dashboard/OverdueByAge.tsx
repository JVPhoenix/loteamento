import { money } from "@/components/ui";
import type { overdueByAge } from "@/utils/dashboard";

export function OverdueByAge({ groups }: { groups: ReturnType<typeof overdueByAge> }) {
  const max = Math.max(1, ...groups.map(({ amount }) => amount));
  return (
    <ul className="flex flex-col gap-4">
      {groups.map(({ label, clients, amount }, i) => (
        <li key={label}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <span>
              {label}{" "}
              <span className="text-sm text-gray-300">
                · {clients} {clients === 1 ? "contrato" : "contratos"}
              </span>
            </span>
            <b className="ml-auto tabular-nums">{money(amount)}</b>
          </div>
          <div aria-hidden className="mt-1 h-3">
            {amount > 0 && (
              <div
                className="h-full min-w-1 origin-left animate-growRight rounded-r bg-chartRed"
                style={{ width: `${(amount / max) * 100}%`, animationDelay: `${i * 60}ms` }}
              />
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
