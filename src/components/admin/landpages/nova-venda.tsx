import { useClientsData } from "@/context/ClientsDataContext";
import { useLotesData } from "@/context/LotesDataContext";
import { usePhotosData } from "@/context/PhotosDataContext";
import { FilterSelector, LotesDataInterface, LotesStatus, PageSelector } from "@/types";
import {
  cleanRules,
  ContractRules,
  describeRules,
  financedPrice,
  installmentDueDate,
  installmentValue,
  isValidRules,
  startDateFromFirstInstallment,
} from "@/utils/contract";
import { maskContractNumber, maskCpf, maskPhone, Sale, saleErrors, SaleErrors } from "@/utils/sale";
import Link from "next/link";
import { cloneElement, ReactElement, ReactNode, useId, useRef, useState } from "react";
import { twMerge } from "tailwind-merge";
import LotesMap, { mapLegend } from "../../utils/LotesMap";
import AdminContractRules from "../others/AdminContractRules";

const plans = [0, 12, 24, 36, 48, 60];
const emptyForm = {
  name: "",
  cpf: "",
  birth: "",
  phone: "",
  address: "",
  contractNumber: "",
  plan: null as number | null,
  firstInstallment: "",
  customPrice: false,
  price: 0,
  customEntrance: false,
  entrance: 0,
  digitalContract: "",
  obs: "",
  rules: {} as ContractRules,
  special: false,
};

const money = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const inputStyle =
  "w-full rounded-lg border border-gray-400 bg-white p-3 text-base text-black1 outline-none focus:border-brand focus:ring-2 focus:ring-brand/40 aria-[invalid=true]:border-red-600";
const primaryButton =
  "rounded-lg bg-brand px-6 py-3 font-bold text-white hover:bg-brandDark disabled:opacity-60 disabled:cursor-wait";
const secondaryButton = "rounded-lg border border-gray-400 bg-white px-6 py-3 font-bold hover:border-brand";
const choiceStyle = (active: boolean) =>
  twMerge(
    "rounded-lg border border-gray-400 bg-white px-4 py-3 font-bold hover:border-brand",
    active && "border-brand bg-brand text-white",
  );

function Field({ label, error, children }: { label: string; error?: string; children: ReactElement }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-bold">
        {label}
      </label>
      {cloneElement(children, { id, "aria-invalid": !!error, "aria-describedby": error && `${id}-erro` })}
      <ErrorText id={`${id}-erro`}>{error}</ErrorText>
    </div>
  );
}

const ErrorText = ({ id, children }: { id?: string; children?: ReactNode }) =>
  children ? (
    <p id={id} data-erro className="text-sm font-bold text-red-700">
      {children}
    </p>
  ) : null;

const Card = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="flex flex-col gap-4 rounded-xl border border-gray-200 bg-white p-4 md:p-6">
    <h2 className="text-xl font-bold text-brandDark">{title}</h2>
    {children}
  </section>
);

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex justify-between gap-4 border-b border-gray-200 py-2">
    <dt className="text-gray-600">{label}</dt>
    <dd className="text-right font-bold break-words min-w-0">{children}</dd>
  </div>
);

// Digita-se só os números, e os dois últimos são os centavos
function MoneyInput({ value, onChange, ...props }: { value: number; onChange: (value: number) => void }) {
  return (
    <input
      {...props}
      inputMode="numeric"
      className={inputStyle}
      value={value ? money(value) : ""}
      placeholder="R$ 0,00"
      onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, "").slice(0, 10)) / 100)}
    />
  );
}

export default function NewSale() {
  const { lotesData, reloadLotes } = useLotesData();
  const { clientsData } = useClientsData();
  const photos = usePhotosData();

  const [phase, setPhase] = useState<1 | 2>(2);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [showErrors, setShowErrors] = useState(false);
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState("");
  const [done, setDone] = useState<{ name: string; lotes: string } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const page = useRef<HTMLDivElement>(null);

  const change = (values: Partial<typeof emptyForm>) => setForm((state) => ({ ...state, ...values }));

  const lotes = (lotesData ?? []).filter((lote) => lote.phase === phase).sort((a, b) => a.value - b.value);
  const available = lotes.filter((lote) => lote.situation !== LotesStatus.Sold);
  // Um lote vendido por outra pessoa enquanto a tela está aberta sai da escolha
  const selected = selectedIds.flatMap((id) => available.find((lote) => lote.id === id) ?? []);
  const mapImage = photos
    ?.filter((photo) => photo.phase === phase && photo.type === FilterSelector.Showcase)
    .sort((a, b) => a.value - b.value)[0]?.url;

  const toggleLote = (lote: LotesDataInterface) => {
    const adding = !selectedIds.includes(lote.id);
    setSelectedIds((ids) => (adding ? [...ids, lote.id] : ids.filter((id) => id !== lote.id)));
    // A reserva já tem o nome e o contato do interessado
    if (adding && lote.situation === LotesStatus.Blocked && !form.name && !form.phone) {
      change({ name: lote.reservedFor ?? "", phone: maskPhone(lote.reservedForContact ?? "") });
    }
  };

  // VALORES
  const plan = form.plan ?? 0;
  const tablePrice = selected.reduce((total, lote) => total + lote.price, 0);
  const price = form.customPrice ? form.price : tablePrice;
  const entrance = form.customEntrance ? form.entrance : price * 0.1;
  const financed = financedPrice({ price, entrance: form.customEntrance ? form.entrance : null });
  const installment = installmentValue(financed, plan, 1);
  // Enquanto uma regra está incompleta, os valores são mostrados sem ela
  const rules = isValidRules(form.rules) ? cleanRules(form.rules) : null;
  const startDate = form.firstInstallment ? startDateFromFirstInstallment(form.firstInstallment) : "";
  const dueDate = (number: number) => installmentDueDate({ startDate, rules }, number).toLocaleDateString("pt-BR");

  const sale: Sale = {
    loteIds: selected.map((lote) => lote.id),
    client: {
      name: form.name,
      cpf: form.cpf,
      birth: form.birth.split("-").reverse().join("-"),
      phone: form.phone,
      address: form.address,
      contractNumber: form.contractNumber,
      plan: form.plan ?? NaN,
      startDate,
      price: form.customPrice ? form.price : undefined,
      entrance: plan > 0 && form.customEntrance ? form.entrance : null,
      digitalContract: form.digitalContract.trim(),
      obs: form.obs || null,
      rules: form.rules,
      standard: !form.special,
    },
  };

  const errors: SaleErrors = saleErrors(sale);
  if (!errors.contractNumber && clientsData?.some((client) => client.contractNumber === form.contractNumber)) {
    errors.contractNumber = "Já existe um contrato com este número";
  }
  if (!errors.entrance && plan > 0 && price > 0 && financed <= 0) {
    errors.entrance = "A entrada é maior que o valor do lote";
  }
  const shown: SaleErrors = showErrors ? errors : {};

  const review = () => {
    setFailure("");
    if (Object.keys(errors).length) {
      setShowErrors(true);
      setTimeout(() => {
        page.current?.querySelector("[data-erro]")?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
      return;
    }
    dialog.current?.showModal();
  };

  const confirm = async () => {
    setSending(true);
    setFailure("");
    try {
      const response = await fetch("/api/vendas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sale),
      });
      if (!response.ok) {
        const { message } = await response.json().catch(() => ({ message: "" }));
        setFailure(message || "Não foi possível salvar a venda. Nada foi alterado.");
        return;
      }
      dialog.current?.close();
      setDone({ name: form.name, lotes: selected.map((lote) => lote.label).join(", ") });
      setSelectedIds([]);
      setForm(emptyForm);
      setShowErrors(false);
      window.scrollTo({ top: 0 });
    } catch {
      setFailure("Sem resposta do servidor. Antes de tentar de novo, confira em Buscar se a venda foi salva.");
    } finally {
      setSending(false);
      reloadLotes();
    }
  };

  if (done) {
    return (
      <div className="flex w-full flex-1 flex-col items-center justify-center gap-4 bg-paper p-6 text-center text-black1">
        <h1 className="text-3xl font-bold text-brandDark">Venda registrada</h1>
        <p>
          <b>{done.name}</b> foi cadastrado e o mapa já mostra como vendido: <b>{done.lotes}</b>.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <button className={primaryButton} onClick={() => setDone(null)}>
            Nova venda
          </button>
          <Link className={secondaryButton} href={PageSelector.AdminSearch}>
            Ir para a busca
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div ref={page} className="flex w-full flex-1 flex-col bg-paper text-black1">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 p-4 md:p-6">
        <h1 className="text-3xl font-bold text-brandDark">Nova venda</h1>

        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Card title="1. Lote">
            <div className="flex gap-2">
              {([1, 2] as const).map((number) => (
                <button
                  key={number}
                  aria-pressed={phase === number}
                  className={choiceStyle(phase === number)}
                  onClick={() => {
                    if (phase === number) return;
                    // Cada contrato é de uma etapa só
                    setPhase(number);
                    setSelectedIds([]);
                  }}
                >
                  {number}ª etapa
                </button>
              ))}
            </div>

            {!lotesData ? (
              <p>Carregando lotes...</p>
            ) : (
              <>
                <div className="overflow-hidden rounded-lg border border-gray-200">
                  <LotesMap
                    phase={phase}
                    imageUrl={mapImage}
                    lotes={lotes}
                    selectedIds={selectedIds}
                    onToggle={toggleLote}
                  />
                </div>
                <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  {mapLegend.map(({ label, color }) => (
                    <li key={label} className="flex items-center gap-2">
                      <span className={twMerge("h-4 w-4 rounded", color)} /> {label}
                    </li>
                  ))}
                </ul>
                <Field label="Toque no mapa ou escolha na lista" error={shown.loteIds}>
                  <select
                    className={inputStyle}
                    value=""
                    onChange={(e) => {
                      const lote = available.find(({ id }) => id === e.target.value);
                      if (lote) toggleLote(lote);
                    }}
                  >
                    <option value="">Adicionar lote...</option>
                    {[LotesStatus.Free, LotesStatus.Blocked].map((situation) => (
                      <optgroup key={situation} label={situation === LotesStatus.Free ? "Livres" : "Reservados"}>
                        {available
                          .filter((lote) => lote.situation === situation && !selectedIds.includes(lote.id))
                          .map((lote) => (
                            <option key={lote.id} value={lote.id}>
                              {lote.label}
                              {lote.reservedFor && situation === LotesStatus.Blocked && ` (${lote.reservedFor})`}
                            </option>
                          ))}
                      </optgroup>
                    ))}
                  </select>
                </Field>
                {selected.map((lote) => (
                  <div key={lote.id} className="flex items-center justify-between gap-3 rounded-lg bg-paper p-3">
                    <div>
                      <b>{lote.label}</b>
                      <p className="text-sm text-gray-600">
                        {lote.size} · {money(lote.price)}
                      </p>
                      {lote.situation === LotesStatus.Blocked && (
                        <p className="text-sm font-bold">Reservado para {lote.reservedFor || "não informado"}</p>
                      )}
                    </div>
                    <button className="p-2 font-bold text-red-700 underline" onClick={() => toggleLote(lote)}>
                      Tirar
                    </button>
                  </div>
                ))}
              </>
            )}
          </Card>

          <div className="flex flex-col gap-4">
            <Card title="2. Cliente">
              <Field label="Nome completo" error={shown.name}>
                <input className={inputStyle} value={form.name} onChange={(e) => change({ name: e.target.value })} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="CPF" error={shown.cpf}>
                  <input
                    className={inputStyle}
                    inputMode="numeric"
                    placeholder="000.000.000-00"
                    value={form.cpf}
                    onChange={(e) => change({ cpf: maskCpf(e.target.value) })}
                  />
                </Field>
                <Field label="Data de nascimento" error={shown.birth}>
                  <input
                    type="date"
                    className={inputStyle}
                    value={form.birth}
                    onChange={(e) => change({ birth: e.target.value })}
                  />
                </Field>
                <Field label="Telefone" error={shown.phone}>
                  <input
                    className={inputStyle}
                    inputMode="tel"
                    placeholder="(86) 99999-9999"
                    value={form.phone}
                    onChange={(e) => change({ phone: maskPhone(e.target.value) })}
                  />
                </Field>
                <Field label="Número do contrato" error={shown.contractNumber}>
                  <input
                    className={inputStyle}
                    inputMode="numeric"
                    placeholder="000000-0000"
                    value={form.contractNumber}
                    onChange={(e) => change({ contractNumber: maskContractNumber(e.target.value) })}
                  />
                </Field>
              </div>
              <Field label="Endereço" error={shown.address}>
                <input
                  className={inputStyle}
                  value={form.address}
                  onChange={(e) => change({ address: e.target.value })}
                />
              </Field>
            </Card>

            <Card title="3. Pagamento">
              <div className="flex flex-col gap-1">
                <span className="text-sm font-bold">Plano</span>
                <div className="flex flex-wrap items-center gap-2">
                  {plans.map((number) => (
                    <button
                      key={number}
                      aria-pressed={form.plan === number}
                      className={choiceStyle(form.plan === number)}
                      onClick={() => change({ plan: number })}
                    >
                      {number === 0 ? "À vista" : `${number}x`}
                    </button>
                  ))}
                  <input
                    aria-label="Outra quantidade de parcelas"
                    className={twMerge(inputStyle, "w-24")}
                    inputMode="numeric"
                    placeholder="Outro"
                    value={form.plan === null || plans.includes(form.plan) ? "" : form.plan}
                    onChange={(e) => {
                      const typed = e.target.value.replace(/\D/g, "").slice(0, 3);
                      change({ plan: typed ? Number(typed) : null });
                    }}
                  />
                </div>
                <ErrorText>{shown.plan}</ErrorText>
              </div>

              <Field label={form.plan === 0 ? "Data do pagamento" : "Data da 1ª parcela"} error={shown.startDate}>
                <input
                  type="date"
                  className={inputStyle}
                  value={form.firstInstallment}
                  onChange={(e) => change({ firstInstallment: e.target.value })}
                />
              </Field>

              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-brand"
                  checked={form.customPrice}
                  onChange={(e) => change({ customPrice: e.target.checked, price: tablePrice })}
                />
                Valor diferente da tabela
              </label>
              {form.customPrice && (
                <Field label="Valor à vista do lote" error={shown.price}>
                  <MoneyInput value={form.price} onChange={(value) => change({ price: value })} />
                </Field>
              )}

              {plan > 0 && (
                <>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      className="h-5 w-5 accent-brand"
                      checked={form.customEntrance}
                      onChange={(e) => change({ customEntrance: e.target.checked, entrance: 0 })}
                    />
                    Entrada diferente de 10%
                  </label>
                  {form.customEntrance && (
                    <Field label="Valor da entrada" error={shown.entrance}>
                      <MoneyInput value={form.entrance} onChange={(value) => change({ entrance: value })} />
                    </Field>
                  )}
                </>
              )}
            </Card>

            <Card title="4. Extras (opcional)">
              <Field label="Link do contrato digital" error={shown.digitalContract}>
                <input
                  className={inputStyle}
                  type="url"
                  placeholder="https://"
                  value={form.digitalContract}
                  onChange={(e) => change({ digitalContract: e.target.value })}
                />
              </Field>
              <Field label="Observação" error={shown.obs}>
                <textarea
                  className={inputStyle}
                  rows={2}
                  value={form.obs}
                  onChange={(e) => change({ obs: e.target.value })}
                />
              </Field>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-brand"
                  checked={form.special}
                  onChange={(e) => change({ special: e.target.checked })}
                />
                Contrato especial
              </label>
              <details open={!!shown.rules || undefined}>
                <summary className="cursor-pointer font-bold text-brandDark">Regras próprias deste contrato</summary>
                <div className="pt-4">
                  <AdminContractRules rules={form.rules} onChange={(value) => change({ rules: value })} />
                </div>
              </details>
              <ErrorText>{shown.rules}</ErrorText>
            </Card>
          </div>
        </div>
      </div>

      <div className="sticky bottom-0 z-30 border-t border-gray-300 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 md:px-6">
          <div className="min-w-0" aria-live="polite">
            {!selected.length ? (
              <p className="font-bold">Escolha um lote</p>
            ) : (
              <>
                <p className="truncate text-sm text-gray-600">{selected.map((lote) => lote.label).join(", ")}</p>
                <p className="font-bold">
                  {plan > 0 && financed > 0
                    ? `${money(entrance)} + ${plan}x de ${money(installment)}`
                    : `${money(price)} à vista`}
                </p>
              </>
            )}
          </div>
          <button className={twMerge(primaryButton, "shrink-0")} onClick={review}>
            Conferir venda
          </button>
        </div>
      </div>

      <dialog
        ref={dialog}
        aria-labelledby="conferir-venda"
        className="w-[min(32rem,calc(100vw-2rem))] rounded-xl p-6 text-black1 backdrop:bg-black/60"
        onCancel={(e) => sending && e.preventDefault()}
      >
        <h2 id="conferir-venda" className="mb-2 text-2xl font-bold text-brandDark">
          Confira a venda
        </h2>
        <dl>
          <Row label="Lote">{selected.map((lote) => lote.label).join(", ")}</Row>
          <Row label="Etapa">{phase}ª</Row>
          <Row label="Cliente">{form.name}</Row>
          <Row label="CPF">{form.cpf}</Row>
          <Row label="Contrato">{form.contractNumber}</Row>
          {plan > 0 ? (
            <>
              <Row label="Entrada">{money(entrance)}</Row>
              <Row label="Parcelas">
                {plan}x de {money(installment)}
              </Row>
              {startDate && (
                <>
                  <Row label="1ª parcela">{dueDate(1)}</Row>
                  <Row label="Última parcela">{dueDate(plan)}</Row>
                </>
              )}
              {!rules?.noReadjust && plan > 12 && <Row label="Reajuste">5% a cada 12 parcelas</Row>}
            </>
          ) : (
            <Row label="Valor à vista">{money(price)}</Row>
          )}
          {describeRules(rules).map((rule) => (
            <Row key={rule} label="Regra">
              {rule}
            </Row>
          ))}
        </dl>
        {failure && (
          <p role="alert" className="mt-4 rounded-lg bg-red-100 p-3 font-bold text-red-800">
            {failure}
          </p>
        )}
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button className={secondaryButton} disabled={sending} onClick={() => dialog.current?.close()}>
            Voltar
          </button>
          <button className={primaryButton} disabled={sending} onClick={confirm}>
            {sending ? "Salvando..." : "Confirmar venda"}
          </button>
        </div>
      </dialog>
    </div>
  );
}
