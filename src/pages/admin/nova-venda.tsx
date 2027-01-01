import ContractRulesForm from "@/components/clients/ContractRulesForm";
import LoteSelect from "@/components/lotes/LoteSelect";
import LotesMap from "@/components/lotes/LotesMap";
import {
  Card,
  Check,
  choiceStyle,
  ErrorText,
  Disclosure,
  Field,
  iconButton,
  inputStyle,
  Modal,
  money,
  MoneyInput,
  PageTitle,
  PhaseTabs,
  primaryButton,
  Row,
  secondaryButton,
} from "@/components/ui";
import { Loading } from "@/components/Loading";
import { useClientsData } from "@/context/ClientsDataContext";
import { useLotesData } from "@/context/LotesDataContext";
import { LotesDataInterface, LotesStatus, PageSelector } from "@/types";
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
import { maskContractNumber, maskCpf, maskPhone, nextContractNumber, Sale, saleErrors, SaleErrors } from "@/utils/sale";
import { digitalFile } from "@/utils/client";
import { send } from "@/utils/request";
import { FileDown, Plus, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useRef, useState } from "react";
import { twMerge } from "tailwind-merge";

const plans = [0, 12, 24, 36, 48, 60];
const emptyForm = {
  name: "",
  cpf: "",
  birth: "",
  phone: "",
  address: "",
  contractNumber: null as string | null, // null: o próximo da etapa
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

export default function NewSale() {
  const { lotesData, reloadLotes } = useLotesData();
  const { clientsData, reloadClients } = useClientsData();
  const { query } = useRouter();

  const [phase, setPhase] = useState<1 | 2>(2);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [showErrors, setShowErrors] = useState(false);
  const [sending, setSending] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [failure, setFailure] = useState("");
  const [done, setDone] = useState<{ name: string; lotes: string; contractNumber: string } | null>(null);
  const page = useRef<HTMLDivElement>(null);

  const change = (values: Partial<typeof emptyForm>) => setForm((state) => ({ ...state, ...values }));

  const lotes = (lotesData ?? []).filter((lote) => lote.phase === phase).sort((a, b) => a.value - b.value);
  const available = lotes.filter((lote) => lote.situation !== LotesStatus.Sold);
  // Um lote vendido por outra pessoa enquanto a tela está aberta sai da escolha
  const selected = selectedIds.flatMap((id) => available.find((lote) => lote.id === id) ?? []);
  const toggleLote = (lote: LotesDataInterface) => {
    const adding = !selectedIds.includes(lote.id);
    setSelectedIds((ids) => {
      const others = ids.filter((id) => id !== lote.id);
      return adding ? [...others, lote.id] : others;
    });
    // A reserva já tem o nome e o contato do interessado
    if (adding && lote.situation === LotesStatus.Blocked && !form.name && !form.phone) {
      change({ name: lote.reservedFor ?? "", phone: maskPhone(lote.reservedForContact ?? "") });
    }
  };

  // Veio da tela de lotes, com o lote já escolhido
  const [preselected, setPreselected] = useState(false);
  useEffect(() => {
    if (preselected || !lotesData || typeof query.lote !== "string") return;
    const lote = lotesData.find(({ id }) => id === query.lote);
    setPreselected(true);
    if (!lote || lote.situation === LotesStatus.Sold) return;
    setPhase(lote.phase === 1 ? 1 : 2);
    toggleLote(lote);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lotesData, query.lote, preselected]);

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

  const contractNumber =
    form.contractNumber ??
    (clientsData ? nextContractNumber(phase, clientsData.map((client) => client.contractNumber)) : "");

  const sale: Sale = {
    loteIds: selected.map((lote) => lote.id),
    client: {
      name: form.name,
      cpf: form.cpf,
      birth: form.birth.split("-").reverse().join("-"),
      phone: form.phone,
      address: form.address,
      contractNumber,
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
  if (!errors.contractNumber && clientsData?.some((client) => client.contractNumber === contractNumber)) {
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
        page.current?.querySelector("[data-erro]")?.scrollIntoView({ block: "center" });
        page.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus({ preventScroll: true });
      });
      return;
    }
    setReviewing(true);
  };

  const confirm = async () => {
    setSending(true);
    const error = await send("/api/vendas", "POST", sale);
    await Promise.all([reloadLotes(), reloadClients()]);
    setSending(false);
    setFailure(error);
    if (error) return;
    setReviewing(false);
    setDone({
      name: form.name,
      lotes: selected.map((lote) => lote.label).join(", "),
      contractNumber,
    });
    setSelectedIds([]);
    setForm(emptyForm);
    setShowErrors(false);
    window.scrollTo({ top: 0 });
  };

  if (done) {
    const created = clientsData?.find((client) => client.contractNumber === done.contractNumber);
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
        <PageTitle>Nova venda</PageTitle>
        <h1 className="text-3xl font-bold text-yellow1">Venda registrada</h1>
        <p>
          <b>{done.name}</b> foi cadastrado e o mapa já mostra como vendido: <b>{done.lotes}</b>.
        </p>
        <p className="max-w-xl">
          O acesso à Área do cliente também está criado: o login é o CPF e a primeira senha é a data de nascimento, só com
          números.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          {created && !digitalFile(created.digitalContract) && (
            <Link className={primaryButton} href={`${PageSelector.AdminContract}?id=${created.id}`}>
              <FileDown size={18} /> Gerar contrato em PDF
            </Link>
          )}
          <button type="button" className={secondaryButton} onClick={() => setDone(null)}>
            <Plus size={18} /> Nova venda
          </button>
          <Link className={secondaryButton} href={PageSelector.AdminClients}>
            Ver clientes
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div ref={page} className="flex flex-1 flex-col">
      <PageTitle>Nova venda</PageTitle>
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 p-4 md:p-6">
        <h1 className="text-3xl font-bold text-yellow1">Nova venda</h1>

        <div className="grid items-start gap-4 xl:grid-cols-2">
          <Card title="1. Lote">
            <PhaseTabs
              phase={phase}
              onChange={(number) => {
                // Cada contrato é de uma etapa só
                setPhase(number);
                setSelectedIds([]);
              }}
            />

            {!lotesData ? (
              <Loading />
            ) : (
              <>
                <LotesMap
                  phase={phase}
                  lotes={lotes}
                  selectedIds={selectedIds}
                  onSelect={toggleLote}
                  canSelect={(lote) => lote.situation !== LotesStatus.Sold}
                  showReserved
                />
                <Field label="Toque no mapa ou escolha na lista" error={shown.loteIds}>
                  <LoteSelect
                    lotes={available.filter(({ id }) => !selectedIds.includes(id))}
                    onSelect={toggleLote}
                  />
                </Field>
                {selected.map((lote) => (
                  <div key={lote.id} className="flex items-center justify-between gap-3 rounded-lg bg-paper p-3">
                    <div>
                      <b>{lote.label}</b>
                      <p className="text-sm text-gray-300">
                        {lote.size} · {money(lote.price)}
                      </p>
                      {lote.situation === LotesStatus.Blocked && (
                        <p className="text-sm font-bold">Reservado para {lote.reservedFor || "não informado"}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      aria-label={`Tirar ${lote.label}`}
                      title="Tirar"
                      className={iconButton}
                      onClick={() => toggleLote(lote)}
                    >
                      <X size={16} />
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
                <Field label="Número do contrato (automático)" error={shown.contractNumber}>
                  <input
                    className={inputStyle}
                    inputMode="numeric"
                    placeholder="000000-0000"
                    value={contractNumber}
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
                <span className="text-sm font-semibold text-gray-200">Plano</span>
                <div className="flex flex-wrap items-center gap-2">
                  {plans.map((number) => (
                    <button
                      key={number}
                      type="button"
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

              <Check
                label="Valor diferente da tabela"
                checked={form.customPrice}
                onChange={(checked) => change({ customPrice: checked, price: tablePrice })}
              />
              {form.customPrice && (
                <Field label="Valor à vista do lote" error={shown.price}>
                  <MoneyInput value={form.price} onChange={(value) => change({ price: value })} />
                </Field>
              )}

              {plan > 0 && (
                <>
                  <Check
                label="Entrada diferente de 10%"
                checked={form.customEntrance}
                onChange={(checked) => change({ customEntrance: checked, entrance: 0 })}
              />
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
              <Field label="Observação (só a equipe vê)" error={shown.obs}>
                <textarea
                  className={inputStyle}
                  rows={2}
                  value={form.obs}
                  onChange={(e) => change({ obs: e.target.value })}
                />
              </Field>
              <Check
                label="Contrato especial"
                checked={form.special}
                onChange={(checked) => change({ special: checked })}
              />
              <Disclosure label="Regras próprias deste contrato" open={!!shown.rules}>
                <ContractRulesForm rules={form.rules} onChange={(value) => change({ rules: value })} />
              </Disclosure>
              <ErrorText>{shown.rules}</ErrorText>
            </Card>
          </div>
        </div>
      </div>

      <div className="sticky bottom-0 z-30 border-t border-line bg-black">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 md:px-6">
          <div className="min-w-0" aria-live="polite">
            {!selected.length ? (
              <p className="font-bold">Escolha um lote</p>
            ) : (
              <>
                <p className="truncate text-sm text-gray-300">{selected.map((lote) => lote.label).join(", ")}</p>
                <p className="font-bold">
                  {plan > 0 && financed > 0
                    ? `${money(entrance)} + ${plan}x de ${money(installment)}`
                    : `${money(price)} à vista`}
                </p>
              </>
            )}
          </div>
          <button type="button" className={twMerge(primaryButton, "shrink-0")} onClick={review}>
            Conferir venda
          </button>
        </div>
      </div>

      {reviewing && (
        <Modal
          title="Confira a venda"
          confirmLabel="Confirmar venda"
          onConfirm={confirm}
          onClose={() => setReviewing(false)}
          busy={sending}
          error={failure}
        >
        <dl>
          <Row label="Lote">{selected.map((lote) => lote.label).join(", ")}</Row>
          <Row label="Etapa">{phase}ª</Row>
          <Row label="Cliente">{form.name}</Row>
          <Row label="CPF">{form.cpf}</Row>
          <Row label="Contrato">{contractNumber}</Row>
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
        </Modal>
      )}
    </div>
  );
}
