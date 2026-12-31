import { ContractRules, ContractSurcharge } from "@/utils/contract";
import { Button } from "../../utils/Button";

interface AdminContractRulesInterface {
  rules: ContractRules;
  onChange: (rules: ContractRules) => void;
}

const inputStyle = "text-center rounded-lg text-black p-2 border-2 border-gray-400 w-32";

export default function AdminContractRules({ rules, onChange }: AdminContractRulesInterface) {
  const surcharges = rules.surcharges ?? [];

  const numberInput = (
    label: string,
    value: number | null | undefined,
    setValue: (value: number | undefined) => void,
    step = "1",
  ) => (
    <label className="flex flex-col items-center text-center text-sm font-bold gap-1">
      {label}
      <input
        type="number"
        step={step}
        value={value ?? ""}
        onChange={(e) => setValue(e.target.value === "" ? undefined : Number(e.target.value))}
        className={inputStyle}
      />
    </label>
  );

  const setSurcharges = (list: Partial<ContractSurcharge>[]) =>
    onChange({ ...rules, surcharges: list as ContractSurcharge[] });
  const editSurcharge = (index: number, change: Partial<ContractSurcharge>) =>
    setSurcharges(surcharges.map((item, i) => (i === index ? { ...item, ...change } : item)));

  return (
    <div className="flex flex-col items-center gap-4">
      <p className="text-sm text-center">Preencha só o que for diferente neste contrato.</p>
      <div className="grid response:grid-cols-2 gap-4">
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
      <label className="flex items-center gap-2 font-bold">
        <input
          type="checkbox"
          className="w-5 h-5"
          checked={!!rules.noReadjust}
          onChange={(e) => onChange({ ...rules, noReadjust: e.target.checked || undefined })}
        />
        Sem reajuste anual
      </label>
      {surcharges.map((item, index) => (
        <div key={index} className="flex flex-wrap items-end justify-center gap-2">
          {numberInput("Adicional em R$", item.amount, (amount) => editSurcharge(index, { amount }), "0.01")}
          {numberInput("Da parcela", item.from, (from) => editSurcharge(index, { from }))}
          {numberInput("Até a (vazio = última)", item.to, (to) => editSurcharge(index, { to }))}
          <label className="flex items-center gap-2 text-sm font-bold p-2">
            <input
              type="checkbox"
              className="w-5 h-5"
              checked={!!item.readjust}
              onChange={(e) => editSurcharge(index, { readjust: e.target.checked || undefined })}
            />
            Com reajuste anual
          </label>
          <Button
            className="p-2 border-gray-400 text-inherit hover:text-red-500 hover:border-red-500"
            onClick={() => setSurcharges(surcharges.filter((_, i) => i !== index))}
          >
            Remover
          </Button>
        </div>
      ))}
      <Button className="p-2 border-gray-400 text-inherit" onClick={() => setSurcharges([...surcharges, {}])}>
        Adicionar valor a parcelas
      </Button>
    </div>
  );
}
