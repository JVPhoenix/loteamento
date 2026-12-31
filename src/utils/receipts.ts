import type { ClientsDataInterface, ReceiptInterface } from "@/types";
import { paymentListToSave } from "./client.ts";
import { applyPayment, cleanRules, type ContractRules } from "./contract.ts";
import { parseDate, type Payment } from "./payment.ts";

export type PaidContract = Pick<ClientsDataInterface, "price" | "plan" | "startDate" | "paymentList" | "receipts"> & {
  entrance?: number | null;
  rules?: ContractRules | null;
};

const withBalance = (rules: PaidContract["rules"], balance: number) =>
  cleanRules({ ...rules, balance: Math.round(balance * 100) / 100 || null });

export function addReceipt<T extends PaidContract>(contract: T, payment: Payment, registeredBy: string): T {
  const { date, amount, fee } = payment;
  const { installments, balance } = applyPayment(contract, amount, parseDate(date));
  const balanceChange = balance - (contract.rules?.balance ?? 0);
  return {
    ...contract,
    paymentList: paymentListToSave([...contract.paymentList, ...Array<string>(installments).fill(date)]),
    rules: withBalance(contract.rules, balance),
    receipts: [...contract.receipts, { date, amount, fee, installments, balanceChange, registeredBy }],
  };
}

// O contrato como era antes do recebimento "index". null se as parcelas dele não estão mais na lista.
export function beforeReceipt<T extends PaidContract>(contract: T, index: number): T | null {
  const paymentList = [...contract.paymentList];
  let balance = contract.rules?.balance ?? 0;
  for (const receipt of contract.receipts.slice(index)) {
    for (let i = 0; i < receipt.installments; i++) {
      const position = paymentList.lastIndexOf(receipt.date);
      if (position < 0) return null;
      paymentList.splice(position, 1);
    }
    balance -= receipt.balanceChange;
  }
  return {
    ...contract,
    paymentList: paymentListToSave(paymentList),
    rules: withBalance(contract.rules, balance),
    receipts: contract.receipts.slice(0, index),
  };
}

// Corrige um recebimento, ou apaga quando não há "payment". Os seguintes são calculados de novo.
export function changeReceipt<T extends PaidContract>(contract: T, index: number, payment?: Payment): T | null {
  const before = beforeReceipt(contract, index);
  if (!before) return null;
  const [changed, ...later] = contract.receipts.slice(index);
  const start = payment ? addReceipt(before, payment, changed.registeredBy) : before;
  return later.reduce((current, receipt) => addReceipt(current, receipt, receipt.registeredBy), start);
}

// De qual recebimento é cada parcela paga. undefined nas parcelas lançadas sem valor.
export function receiptOfPayments(payments: string[], receipts: ReceiptInterface[]): (number | undefined)[] {
  const owners: (number | undefined)[] = payments.map(() => undefined);
  receipts.forEach(({ date, installments }, index) => {
    const free = payments.flatMap((paid, position) => (paid === date && owners[position] === undefined ? [position] : []));
    const reserved = receipts
      .slice(index)
      .reduce((total, receipt) => total + (receipt.date === date ? receipt.installments : 0), 0);
    // As sem valor vêm antes, na mesma data
    free.slice(-reserved || free.length).slice(0, installments).forEach((position) => (owners[position] = index));
  });
  return owners;
}
