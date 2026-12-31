// Regras de cálculo do contrato. Todas as telas devem usar estas funções.
//
// startDate ("dd-mm-aaaa") é a data-base: um mês antes da 1ª parcela. A parcela N vence N meses
// depois dela, no mesmo dia, ou no último dia do mês quando esse dia não existe.
// O dia da data-base pode não existir no mês (ex.: "31-02-2026", com 1ª parcela em 31/03), porque
// ele guarda o dia de vencimento combinado. Por isso ela não deve ser lida com new Date().

const MONTHS_PER_YEAR = 12;
const YEARLY_READJUST = 1.05;

// Valor somado às parcelas de "from" até "to" (sem "to": até a última)
export interface ContractSurcharge {
  amount: number;
  from: number;
  to?: number | null;
  readjust?: boolean | null; // sobe 5% a cada 12 parcelas, contadas a partir de "from"
}

// Particularidades do contrato. Sem elas: parcelas mensais, com reajuste anual.
export interface ContractRules {
  interval?: number | null; // meses entre as parcelas
  dueDay?: number | null; // novo dia de vencimento, no mesmo mês de antes
  noReadjust?: boolean | null;
  deferredMonths?: number | null; // meses que as parcelas foram adiadas por acordo
  balance?: number | null; // saldo avulso: positivo é dívida do cliente, negativo é crédito
  surcharges?: ContractSurcharge[];
}

export interface ContractData {
  price: number;
  entrance?: number | null;
  plan: number;
  startDate: string;
  paymentList: string[];
  rules?: ContractRules | null;
}

// monthIndex: meses contados desde o ano 0, para somar meses sem depender de Date
const lastDayOfMonth = (monthIndex: number) =>
  new Date(Math.floor(monthIndex / 12), (monthIndex % 12) + 1, 0).getDate();

const pad = (value: number) => String(value).padStart(2, "0");

// Converte a data da 1ª parcela ("aaaa-mm-dd", do campo de data) na data-base salva no contrato
export function startDateFromFirstInstallment(firstInstallment: string): string {
  const [year, month, day] = firstInstallment.split("-").map(Number);
  const base = year * 12 + (month - 1) - 1;
  return `${pad(day)}-${pad((base % 12) + 1)}-${Math.floor(base / 12)}`;
}

// Vencimento da parcela N. O intervalo conta a partir da 1ª parcela, e o adiamento vale para todas:
// só as parcelas em aberto importam, então não é preciso saber quando o acordo foi feito.
export function installmentDueDate(
  { startDate, rules }: Pick<ContractData, "startDate" | "rules">,
  installment: number,
): Date {
  const [day, month, year] = startDate.split("-").map(Number);
  const months = 1 + (installment - 1) * (rules?.interval || 1) + (rules?.deferredMonths || 0);
  const target = year * 12 + (month - 1) + months;
  return new Date(Math.floor(target / 12), target % 12, Math.min(rules?.dueDay || day, lastDayOfMonth(target)));
}

// Cliente sem pagamentos é salvo com a lista [""]
export const paidInstallments = (paymentList: string[]) => paymentList.filter(Boolean).length;

// Um adicional pode continuar depois do fim do plano. Essas parcelas têm só o valor dele.
export const lastInstallment = ({ plan, rules }: Pick<ContractData, "plan" | "rules">) =>
  Math.max(plan, ...(rules?.surcharges ?? []).map(({ to }) => to ?? 0));

// À vista (plano 0) ou com todas as parcelas pagas, e sem saldo avulso a pagar
export const isPaidOff = (contract: Pick<ContractData, "plan" | "paymentList" | "rules">) =>
  (contract.plan === 0 || paidInstallments(contract.paymentList) >= lastInstallment(contract)) &&
  !((contract.rules?.balance ?? 0) > 0);

// O preço já inclui a entrada padrão de 10%. Com outra entrada, ela é descontada do valor a prazo.
export const financedPrice = ({ price, entrance }: Pick<ContractData, "price" | "entrance">) =>
  entrance ? price * 1.1 - entrance : price;

const contractYear = (installment: number) => Math.floor((installment - 1) / MONTHS_PER_YEAR);

// Valor da parcela N: a cada 12 parcelas, o restante da dívida é reajustado em 5%
export const installmentValue = (financed: number, plan: number, installment: number, noReadjust?: boolean | null) =>
  plan > 0 ? (financed / plan) * (noReadjust ? 1 : YEARLY_READJUST ** contractYear(installment)) : 0;

// Parcela N com os adicionais. "priceAs" é a parcela que define o reajuste já aplicado.
export function amountDue(contract: ContractData, installment: number, priceAs = installment): number {
  const { plan, rules } = contract;
  const extra = (rules?.surcharges ?? [])
    .filter(({ from, to }) => installment >= from && installment <= (to ?? plan))
    .reduce(
      (total, { amount, from, readjust }) =>
        total + amount * (readjust ? YEARLY_READJUST ** Math.max(0, contractYear(priceAs - from + 1)) : 1),
      0,
    );
  const base = installment <= plan ? installmentValue(financedPrice(contract), plan, priceAs, rules?.noReadjust) : 0;
  return base + extra;
}

// Parcelas vencidas e não pagas. A parcela só fica atrasada no dia seguinte ao vencimento.
export function overdueInstallments(contract: ContractData, today = new Date()): number {
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const paid = paidInstallments(contract.paymentList);
  const last = contract.plan === 0 ? 0 : lastInstallment(contract);
  let overdue = 0;
  while (
    paid + overdue < last &&
    installmentDueDate(contract, paid + overdue + 1) < startOfToday
  ) {
    overdue++;
  }
  return overdue;
}

const creditOf = ({ rules }: ContractData) => Math.max(0, -(rules?.balance ?? 0));

function overdueTotal(contract: ContractData, today: Date) {
  const paid = paidInstallments(contract.paymentList);
  let total = 0;
  for (let i = 1; i <= overdueInstallments(contract, today); i++) total += amountDue(contract, paid + i);
  return total;
}

// Valor atrasado, já descontando o crédito do cliente
export const overdueAmount = (contract: ContractData, today = new Date()) =>
  Math.max(0, overdueTotal(contract, today) - creditOf(contract));

// Próxima parcela que ainda não venceu, ou null se não houver
export function nextInstallment(contract: ContractData, today = new Date()) {
  const number = paidInstallments(contract.paymentList) + overdueInstallments(contract, today) + 1;
  if (contract.plan === 0 || number > lastInstallment(contract)) return null;
  // O crédito cobre primeiro as parcelas atrasadas, e o que sobrar desconta desta
  const credit = Math.max(0, creditOf(contract) - overdueTotal(contract, today));
  const amount = Math.max(0, amountDue(contract, number) - credit);
  return { number, dueDate: installmentDueDate(contract, number), amount };
}

// Soma das parcelas em aberto, com os reajustes já aplicados até a próxima parcela a vencer.
// Reajustes futuros não entram. O saldo avulso entra só aqui, porque não tem vencimento.
export function debtBalance(contract: ContractData, today = new Date()): number {
  const paid = paidInstallments(contract.paymentList);
  const last = contract.plan === 0 ? 0 : lastInstallment(contract);
  const next = Math.min(paid + overdueInstallments(contract, today) + 1, last);
  let total = contract.rules?.balance ?? 0;
  for (let installment = paid + 1; installment <= last; installment++) {
    total += amountDue(contract, installment, Math.min(installment, next));
  }
  return total;
}

const isWhole = (value: unknown, min: number) => Number.isInteger(value) && (value as number) >= min;
const isAmount = (value: unknown) => typeof value === "number" && Number.isFinite(value);

// Confere as regras antes de gravar. Usada no formulário e no servidor.
export function isValidRules(rules: unknown): rules is ContractRules {
  if (typeof rules !== "object" || rules === null) return false;
  const { interval, dueDay, noReadjust, deferredMonths, balance, surcharges, ...unknown } = rules as ContractRules;
  return (
    Object.keys(unknown).length === 0 &&
    (interval == null || (isWhole(interval, 1) && interval <= 12)) &&
    (dueDay == null || (isWhole(dueDay, 1) && dueDay <= 31)) &&
    (noReadjust == null || typeof noReadjust === "boolean") &&
    (deferredMonths == null || isWhole(deferredMonths, 0)) &&
    (balance == null || isAmount(balance)) &&
    (surcharges === undefined ||
      (Array.isArray(surcharges) &&
        surcharges.every(
          (item) =>
            isAmount(item?.amount) &&
            isWhole(item.from, 1) &&
            (item.to == null || isWhole(item.to, item.from)) &&
            (item.readjust == null || typeof item.readjust === "boolean"),
        )))
  );
}

// Sem nenhuma regra preenchida, o contrato é salvo como comum
export const cleanRules = (rules: ContractRules) => (describeRules(rules).length ? rules : null);

const currency = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function describeRules(rules?: ContractRules | null): string[] {
  if (!rules) return [];
  const { interval, dueDay, noReadjust, deferredMonths, balance, surcharges = [] } = rules;
  const lines: string[] = [];
  if (interval && interval > 1) lines.push(`Uma parcela a cada ${interval} meses`);
  if (dueDay) lines.push(`Vencimento alterado para o dia ${dueDay}`);
  if (noReadjust) lines.push("Sem reajuste anual");
  if (deferredMonths) lines.push(`Parcelas adiadas em ${deferredMonths} ${deferredMonths === 1 ? "mês" : "meses"}`);
  for (const { amount, from, to, readjust } of surcharges) {
    const range = to === from ? `na parcela ${from}` : `da parcela ${from} até a ${to ?? "última"}`;
    lines.push(`Adicional de ${currency(amount)} ${range}${readjust ? ", com reajuste anual" : ""}`);
  }
  if (balance) lines.push(balance > 0 ? `Saldo avulso a pagar: ${currency(balance)}` : `Crédito do cliente: ${currency(-balance)}`);
  return lines;
}

export interface PaymentResult {
  installments: number; // parcelas quitadas
  balance: number; // saldo avulso depois do pagamento
}

// O valor recebido, somado ao crédito que já existia, quita as parcelas que alcançar.
// O que sobra paga o saldo avulso e, se ainda sobrar, vira crédito para a próxima parcela.
export function applyPayment(contract: ContractData, amount: number, today = new Date()): PaymentResult {
  const paid = paidInstallments(contract.paymentList);
  const last = contract.plan === 0 ? 0 : lastInstallment(contract);
  const current = paid + overdueInstallments(contract, today) + 1;
  const balance = contract.rules?.balance ?? 0;
  let available = amount + Math.max(0, -balance);
  let installments = 0;
  // O carnê é pago em valores arredondados: aceita a diferença de 1 centavo por parcela
  const cents = () => 0.01 * (installments + 1);

  while (paid + installments < last) {
    const number = paid + installments + 1;
    const due = amountDue(contract, number, Math.min(number, current));
    if (available + cents() < due) break;
    available -= due;
    installments++;
  }

  const left = Math.abs(available) <= cents() && installments ? 0 : available;
  return { installments, balance: Math.round((Math.max(0, balance) - left) * 100) / 100 || 0 };
}

// Valor sugerido ao receber: a parcela mais antiga em aberto, com o desconto do crédito, ou o saldo avulso
export function paymentDue(contract: ContractData): number {
  const next = paidInstallments(contract.paymentList) + 1;
  const last = contract.plan === 0 ? 0 : lastInstallment(contract);
  const due = next <= last ? amountDue(contract, next) - creditOf(contract) : contract.rules?.balance ?? 0;
  return Math.round(Math.max(0, due) * 100) / 100;
}
