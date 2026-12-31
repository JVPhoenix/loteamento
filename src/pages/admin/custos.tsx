import {
  Card,
  dangerTone,
  Field,
  iconButton,
  inputStyle,
  Modal,
  money,
  MoneyInput,
  PageTitle,
  primaryButton,
  Row,
} from "@/components/ui";
import { useExpensesData } from "@/context/ExpensesDataContext";
import { monthTitle } from "@/utils/dashboard";
import {
  costsByCategory,
  expenseCategories,
  expenseError,
  expenseMonth,
  SavedExpense,
  sortExpenses,
} from "@/utils/expense";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { twMerge } from "tailwind-merge";

const today = () => new Date().toLocaleDateString("pt-BR").replaceAll("/", "-");
const flip = (date: string) => date.split("-").reverse().join("-");

function ExpenseModal({ expense, onClose }: { expense?: SavedExpense; onClose: () => void }) {
  const { saveExpense } = useExpensesData();
  const [form, setForm] = useState(() => ({
    date: expense?.date ?? today(),
    category: expense?.category ?? "",
    description: expense?.description ?? "",
    amount: expense?.amount ?? 0,
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const confirm = async () => {
    const invalid = expenseError(form);
    if (invalid) return setError(invalid);
    setBusy(true);
    const failure = await saveExpense(expense ? "PUT" : "POST", { ...form, id: expense?.id });
    setBusy(false);
    setError(failure);
    if (!failure) onClose();
  };

  return (
    <Modal
      title={expense ? "Corrigir custo" : "Lançar custo"}
      confirmLabel={expense ? "Salvar" : "Lançar"}
      onConfirm={confirm}
      onClose={onClose}
      busy={busy}
      error={error}
    >
      <div className="flex flex-col gap-4">
        <Field label="Valor">
          <MoneyInput value={form.amount} onChange={(amount) => setForm({ ...form, amount })} />
        </Field>
        <Field label="Tipo">
          <select
            className={inputStyle}
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          >
            <option value="">Selecione...</option>
            {expenseCategories.map((category) => (
              <option key={category}>{category}</option>
            ))}
          </select>
        </Field>
        <Field label="Descrição">
          <input
            className={inputStyle}
            maxLength={200}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </Field>
        <Field label="Data em que foi pago">
          <input
            type="date"
            className={inputStyle}
            value={flip(form.date)}
            onChange={(e) => setForm({ ...form, date: flip(e.target.value) })}
          />
        </Field>
      </div>
    </Modal>
  );
}

function RemoveModal({ expense, onClose }: { expense: SavedExpense; onClose: () => void }) {
  const { saveExpense } = useExpensesData();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const confirm = async () => {
    setBusy(true);
    const failure = await saveExpense("DELETE", { id: expense.id });
    setBusy(false);
    setError(failure);
    if (!failure) onClose();
  };

  return (
    <Modal
      title="Apagar este custo?"
      confirmLabel="Apagar"
      onConfirm={confirm}
      onClose={onClose}
      busy={busy}
      error={error}
      danger
    >
      <p>
        {expense.description}, {money(expense.amount)}, de {expense.date.replaceAll("-", "/")}. O lucro do mês é
        calculado de novo.
      </p>
    </Modal>
  );
}

type Action = { type: "create" } | { type: "edit" | "remove"; expense: SavedExpense };

export default function AdminExpenses() {
  const { expenses, failed } = useExpensesData();
  const [month, setMonth] = useState("");
  const [action, setAction] = useState<Action | null>(null);
  const close = () => setAction(null);

  const all = sortExpenses(expenses ?? []);
  const months = [...new Set(all.map(expenseMonth))];
  const chosen = months.includes(month) ? month : "";
  const shown = all.filter((expense) => !chosen || expenseMonth(expense) === chosen);
  const total = shown.reduce((sum, { amount }) => sum + amount, 0);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4 md:p-6">
      <PageTitle>Custos</PageTitle>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold text-yellow1">Custos</h1>
        <button type="button" className={primaryButton} onClick={() => setAction({ type: "create" })}>
          <Plus size={18} /> Lançar custo
        </button>
      </div>

      {failed && !expenses && (
        <p role="alert">Não foi possível carregar os custos. Atualize a página para tentar de novo.</p>
      )}
      {expenses && !all.length && (
        <Card>
          <p>
            Nenhum custo lançado ainda. Lance aqui o que o loteamento gasta, como comissão, obras e impostos, e o
            Dashboard mostra o lucro de cada mês.
          </p>
        </Card>
      )}

      {all.length > 0 && (
        <>
          <div className="w-full sm:w-64">
            <Field label="Mês">
              <select className={inputStyle} value={chosen} onChange={(e) => setMonth(e.target.value)}>
                <option value="">Todos os meses</option>
                {months.map((period) => (
                  <option key={period} value={period}>
                    {monthTitle(period)}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid items-start gap-4 lg:grid-cols-[3fr_2fr]">
            <Card title="Lançamentos">
              <ul key={chosen} className="animate-appear">
                {shown.map((expense) => (
                  <li
                    key={expense.id}
                    className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line py-3 first:pt-0 last:border-0 last:pb-0"
                  >
                    <div className="flex min-w-0 flex-1 basis-60 items-start justify-between gap-4">
                      <span className="min-w-0 break-words">
                        <b className="block font-semibold">{expense.description}</b>
                        <span className="text-sm text-gray-300">
                          {expense.date.replaceAll("-", "/")} · {expense.category} · por {expense.registeredBy}
                        </span>
                      </span>
                      <b className="whitespace-nowrap">{money(expense.amount)}</b>
                    </div>
                    <div className="ml-auto flex gap-2">
                      <button
                        type="button"
                        aria-label={`Corrigir ${expense.description}`}
                        title="Corrigir"
                        className={iconButton}
                        onClick={() => setAction({ type: "edit", expense })}
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Apagar ${expense.description}`}
                        title="Apagar"
                        className={twMerge(iconButton, dangerTone)}
                        onClick={() => setAction({ type: "remove", expense })}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
            <Card title="Total por tipo">
              <dl>
                {costsByCategory(shown).map(({ category, amount }) => (
                  <Row key={category} label={category}>
                    <span className="whitespace-nowrap">{money(amount)}</span>
                  </Row>
                ))}
                <Row label="Total">
                  <span className="whitespace-nowrap">{money(total)}</span>
                </Row>
              </dl>
            </Card>
          </div>
        </>
      )}

      {action?.type === "create" && <ExpenseModal onClose={close} />}
      {action?.type === "edit" && <ExpenseModal expense={action.expense} onClose={close} />}
      {action?.type === "remove" && <RemoveModal expense={action.expense} onClose={close} />}
    </div>
  );
}
