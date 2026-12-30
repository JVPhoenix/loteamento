// Regras de cálculo do contrato. Todas as telas devem usar estas funções.
//
// startDate ("dd-mm-aaaa") é a data-base: um mês antes da 1ª parcela. A parcela N vence N meses
// depois dela, no mesmo dia, ou no último dia do mês quando esse dia não existe.
// O dia da data-base pode não existir no mês (ex.: "31-02-2026", com 1ª parcela em 31/03), porque
// ele guarda o dia de vencimento combinado. Por isso ela não deve ser lida com new Date().

const MONTHS_PER_YEAR = 12;
const YEARLY_READJUST = 1.05;

export interface ContractData {
  price: number;
  entrance?: number | null;
  plan: number;
  startDate: string;
  paymentList: string[];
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

export function installmentDueDate(startDate: string, installment: number): Date {
  const [day, month, year] = startDate.split("-").map(Number);
  const target = year * 12 + (month - 1) + installment;
  return new Date(Math.floor(target / 12), target % 12, Math.min(day, lastDayOfMonth(target)));
}

// Cliente sem pagamentos é salvo com a lista [""]
export const paidInstallments = (paymentList: string[]) => paymentList.filter(Boolean).length;

// À vista (plano 0) ou com todas as parcelas pagas
export const isPaidOff = ({ plan, paymentList }: Pick<ContractData, "plan" | "paymentList">) =>
  plan === 0 || paidInstallments(paymentList) >= plan;

// O preço já inclui a entrada padrão de 10%. Com outra entrada, ela é descontada do valor a prazo.
export const financedPrice = ({ price, entrance }: Pick<ContractData, "price" | "entrance">) =>
  entrance ? price * 1.1 - entrance : price;

const contractYear = (installment: number) => Math.floor((installment - 1) / MONTHS_PER_YEAR);

// Valor da parcela N: a cada 12 parcelas, o restante da dívida é reajustado em 5%
export const installmentValue = (financed: number, plan: number, installment: number) =>
  plan > 0 ? (financed / plan) * YEARLY_READJUST ** contractYear(installment) : 0;

// Parcelas vencidas e não pagas. A parcela só fica atrasada no dia seguinte ao vencimento.
export function overdueInstallments(contract: ContractData, today = new Date()): number {
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const paid = paidInstallments(contract.paymentList);
  let overdue = 0;
  while (
    paid + overdue < contract.plan &&
    installmentDueDate(contract.startDate, paid + overdue + 1) < startOfToday
  ) {
    overdue++;
  }
  return overdue;
}

export function overdueAmount(contract: ContractData, today = new Date()): number {
  const financed = financedPrice(contract);
  const paid = paidInstallments(contract.paymentList);
  let total = 0;
  for (let i = 1; i <= overdueInstallments(contract, today); i++) {
    total += installmentValue(financed, contract.plan, paid + i);
  }
  return total;
}

// Soma das parcelas em aberto, com os reajustes já aplicados até a próxima parcela a vencer.
// Reajustes futuros não entram.
export function debtBalance(contract: ContractData, today = new Date()): number {
  const financed = financedPrice(contract);
  const paid = paidInstallments(contract.paymentList);
  const next = Math.min(paid + overdueInstallments(contract, today) + 1, contract.plan);
  let total = 0;
  for (let installment = paid + 1; installment <= contract.plan; installment++) {
    total += installmentValue(financed, contract.plan, Math.min(installment, next));
  }
  return total;
}
