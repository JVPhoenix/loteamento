import LoteSelect from "@/components/lotes/LoteSelect";
import {
  Card,
  Check,
  Field,
  iconButton,
  inputStyle,
  money,
  MoneyInput,
  PageTitle,
  PhaseTabs,
  Row,
} from "@/components/ui";
import { useLotesData } from "@/context/LotesDataContext";
import { LotesStatus } from "@/types";
import { installmentValue } from "@/utils/contract";
import { X } from "lucide-react";
import { useState } from "react";

const MAX_PLAN = 60;

export default function AdminSimulations() {
  const { lotesData } = useLotesData();
  const [phase, setPhase] = useState<1 | 2>(2);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [plan, setPlan] = useState(48);
  const [customEntrance, setCustomEntrance] = useState(false);
  const [entrance, setEntrance] = useState(0);
  const [noIncrease, setNoIncrease] = useState(false);

  const free = (lotesData ?? []).filter((lote) => lote.situation === LotesStatus.Free);
  const selected = free.filter(({ id }) => selectedIds.includes(id));
  const price = selected.reduce((total, lote) => total + lote.price, 0);

  // A prazo, o lote custa 10% a mais do que à vista
  const total = noIncrease ? price : price * 1.1;
  const entranceValue = customEntrance ? entrance : price * 0.1;
  const financed = total - entranceValue;
  const years = Array.from({ length: Math.ceil(plan / 12) }, (_, year) => ({
    from: year * 12 + 1,
    to: Math.min((year + 1) * 12, plan),
  }));

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 p-4 md:p-6">
      <PageTitle>Simulações</PageTitle>
      <h1 className="text-3xl font-bold text-yellow1">Simulações</h1>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card title="Condições">
          <PhaseTabs
            phase={phase}
            onChange={(value) => {
              setPhase(value);
              setSelectedIds([]);
            }}
          />
          <Field label="Lote livre (pode somar mais de um)">
            <LoteSelect
              lotes={free
                .filter((lote) => lote.phase === phase && !selectedIds.includes(lote.id))
                .sort((a, b) => a.value - b.value)}
              onSelect={(lote) => setSelectedIds((ids) => [...ids, lote.id])}
            />
          </Field>
          {selected.map((lote) => (
            <div key={lote.id} className="flex items-center justify-between gap-4 rounded-lg bg-paper p-3">
              <span>
                <b>{lote.label}</b> · {lote.size} · {money(lote.price)}
              </span>
              <button
                type="button"
                aria-label={`Remover ${lote.label}`}
                title="Remover"
                className={iconButton}
                onClick={() => setSelectedIds((ids) => ids.filter((id) => id !== lote.id))}
              >
                <X size={16} />
              </button>
            </div>
          ))}
          <Field label="Quantidade de parcelas (1 a 60)">
            <input
              type="number"
              min={1}
              max={MAX_PLAN}
              className={inputStyle}
              value={plan || ""}
              onChange={(e) => setPlan(Math.min(MAX_PLAN, Math.max(0, Math.floor(Number(e.target.value)))))}
            />
          </Field>
          <Check label="Entrada diferente de 10%" checked={customEntrance} onChange={setCustomEntrance} />
          {customEntrance && (
            <Field label="Valor da entrada">
              <MoneyInput value={entrance} onChange={setEntrance} />
            </Field>
          )}
          <Check label="Usar o valor à vista, sem os 10% a mais" checked={noIncrease} onChange={setNoIncrease} />
        </Card>

        <Card title="Resultado">
          {!selected.length || !plan ? (
            <p>Escolha um lote e a quantidade de parcelas.</p>
          ) : financed <= 0 ? (
            <p role="alert" className="font-bold text-red-400">
              A entrada é maior que o valor do lote.
            </p>
          ) : (
            <dl>
              <Row label="À vista">{money(price)}</Row>
              <Row label="Total a prazo, antes dos reajustes">{money(total)}</Row>
              <Row label="Entrada">{money(entranceValue)}</Row>
              <Row label="Restante">{money(financed)}</Row>
              {years.map(({ from, to }) => (
                <Row key={from} label={from === to ? `${from}ª parcela` : `Da ${from}ª à ${to}ª parcela`}>
                  {to - from + 1}x de {money(installmentValue(financed, plan, from))}
                </Row>
              ))}
            </dl>
          )}
        </Card>
      </div>
    </div>
  );
}
