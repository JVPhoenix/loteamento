import { ClientsDataInterface } from "@/types";
import type { HistoryEntry } from "@/utils/history";
import { History } from "lucide-react";
import { useEffect, useState } from "react";
import { Loading } from "../Loading";
import { Card, smallButton } from "../ui";

const when = (at: string) => new Date(at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

// Buscado só quando alguém abre, e de novo a cada alteração do contrato
export default function HistoryCard({ client }: { client: ClientsDataInterface }) {
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<HistoryEntry[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!open) return;
    let current = true;
    (async () => {
      const response = await fetch(`/api/historico?contrato=${client.id}`).catch(() => null);
      const list = response?.ok ? await response.json() : null;
      if (!current) return;
      if (list) setEntries(list);
      setFailed(!list);
    })();
    return () => {
      current = false;
    };
  }, [open, client]);

  return (
    <Card
      title="Histórico de alterações"
      action={
        <button type="button" className={smallButton} aria-expanded={open} onClick={() => setOpen(!open)}>
          <History size={16} /> {open ? "Fechar" : "Ver"}
          <span className="sr-only"> histórico</span>
        </button>
      }
    >
      {!open ? (
        <p className="text-sm text-gray-300">Quem mudou este contrato, quando, e como estava antes.</p>
      ) : failed ? (
        <p role="alert">Não foi possível carregar o histórico. Feche e abra de novo.</p>
      ) : !entries ? (
        <Loading />
      ) : !entries.length ? (
        <p>Nenhuma alteração registrada. O histórico começou em janeiro de 2027.</p>
      ) : (
        <ol className="animate-appear">
          {entries.map(({ id, at, by, action, changes }) => (
            <li key={id} className="border-b border-line py-3 first:pt-0 last:border-0 last:pb-0">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <b className="font-semibold">{action}</b>
                <span className="text-sm text-gray-300">
                  {by} · {when(at)}
                </span>
              </div>
              {changes.length > 0 && (
                <dl className="mt-2 flex flex-col gap-2 text-sm">
                  {changes.map(({ field, before, after }) => (
                    <div key={field} className="min-w-0 break-words">
                      <dt className="text-gray-300">{field}</dt>
                      {before && (
                        <dd>
                          <span className="text-gray-300">Antes:</span> {before}
                        </dd>
                      )}
                      <dd>
                        <span className="text-gray-300">{before ? "Depois:" : "Novo:"}</span> {after ?? "vazio"}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
