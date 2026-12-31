import type { ContractRules, ContractSurcharge } from "@/utils/contract";
import { Plus, Trash2 } from "lucide-react";
import { twMerge } from "tailwind-merge";
import { Check, dangerTone, Field, inputStyle, secondaryButton, smallButton } from "../ui";

interface ContractRulesFormInterface {
  rules: ContractRules;
  onChange: (rules: ContractRules) => void;
}

export default function ContractRulesForm({ rules, onChange }: ContractRulesFormInterface) {
  const surcharges = rules.surcharges ?? [];

  const numberInput = (
    label: string,
    value: number | null | undefined,
    setValue: (value: number | undefined) => void,
    step = "1",
  ) => (
    <Field label={label}>
      <input
        type="number"
        step={step}
        className={inputStyle}
        value={value ?? ""}
        onChange={(e) => setValue(e.target.value === "" ? undefined : Number(e.target.value))}
      />
    </Field>
  );

  const setSurcharges = (list: Partial<ContractSurcharge>[]) =>
    onChange({ ...rules, surcharges: list as ContractSurcharge[] });
  const editSurcharge = (index: number, change: Partial<ContractSurcharge>) =>
    setSurcharges(surcharges.map((item, i) => (i === index ? { ...item, ...change } : item)));

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm">Preencha só o que for diferente neste contrato.</p>
      <div className="grid items-end gap-4 sm:grid-cols-2">
        {numberInput("Meses entre as parcelas", rules.interval, (interval) => onChange({ ...rules, interval }))}
        {numberInput("Novo dia de vencimento", rules.dueDay, (dueDay) => onChange({ ...rules, dueDay }))}
        {numberInput("Meses de adiamento", rules.deferredMonths, (deferredMonths) =>
          onChange({ ...rules, deferredMonths }),
        )}
        {numberInput(
          "Saldo avulso em R$ (negativo = crédito)",
          rules.balance,
          (balance) => onChange({ ...rules, balance }),
          "0.01",
        )}
      </div>
      <Check
        label="Sem reajuste anual"
        checked={!!rules.noReadjust}
        onChange={(checked) => onChange({ ...rules, noReadjust: checked || undefined })}
      />
      {surcharges.map((item, index) => (
        <div key={index} className="flex flex-col gap-3 rounded-lg bg-paper p-3">
          <div className="grid items-end gap-3 sm:grid-cols-3">
            {numberInput("Adicional em R$", item.amount, (amount) => editSurcharge(index, { amount }), "0.01")}
            {numberInput("Da parcela", item.from, (from) => editSurcharge(index, { from }))}
            {numberInput("Até a (vazio = última)", item.to, (to) => editSurcharge(index, { to }))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Check
              label="Com reajuste anual"
              checked={!!item.readjust}
              onChange={(checked) => editSurcharge(index, { readjust: checked || undefined })}
            />
            <button
              type="button"
              className={twMerge(smallButton, dangerTone)}
              onClick={() => setSurcharges(surcharges.filter((_, i) => i !== index))}
            >
              <Trash2 size={16} /> Remover
            </button>
          </div>
        </div>
      ))}
      <button type="button" className={secondaryButton} onClick={() => setSurcharges([...surcharges, {}])}>
        <Plus size={18} /> Adicionar valor a parcelas
      </button>
    </div>
  );
}
