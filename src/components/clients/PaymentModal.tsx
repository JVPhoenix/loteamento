import { useClientsData } from "@/context/ClientsDataContext";
import { ClientsDataInterface } from "@/types";
import { applyPayment, overdueAmount, paidInstallments, paymentDue } from "@/utils/contract";
import { parseDate, paymentError } from "@/utils/payment";
import { beforeReceipt } from "@/utils/receipts";
import { useState } from "react";
import { Field, inputStyle, Modal, money, MoneyInput, Row } from "../ui";

const today = () => new Date().toLocaleDateString("pt-BR").replaceAll("/", "-");
const flip = (date: string) => date.split("-").reverse().join("-");

interface PaymentModalInterface {
  client: ClientsDataInterface;
  receipt?: number; // posição do recebimento a corrigir. Sem ela, registra um novo.
  onClose: () => void;
}

export default function PaymentModal({ client: current, receipt, onClose }: PaymentModalInterface) {
  const { sendPayment } = useClientsData();
  const editing = receipt === undefined ? undefined : current.receipts[receipt];
  // A conta é feita sobre o contrato como era antes do recebimento
  const client = (receipt !== undefined && beforeReceipt(current, receipt)) || current;
  const [date, setDate] = useState(() => editing?.date ?? today());
  const [amount, setAmount] = useState(() => editing?.amount ?? paymentDue(client));
  const [fee, setFee] = useState(editing?.fee ?? 0);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

  const payment = { date, amount, fee };
  const error = paymentError(payment);
  const result = error ? null : applyPayment(client, amount, parseDate(date));
  const first = paidInstallments(client.paymentList) + 1;
  const overdue = overdueAmount(client);
  const balance = client.rules?.balance ?? 0;

  const confirm = async () => {
    if (error) return setFailure(error);
    setBusy(true);
    const problem = await sendPayment(editing ? "PUT" : "POST", {
      id: current.id,
      receipts: current.receipts.length,
      index: receipt,
      ...payment,
    });
    setBusy(false);
    setFailure(problem);
    if (!problem) onClose();
  };

  return (
    <Modal
      title={editing ? "Corrigir pagamento" : "Registrar pagamento"}
      confirmLabel={editing ? "Salvar" : "Registrar"}
      onConfirm={confirm}
      onClose={onClose}
      busy={busy}
      error={failure}
    >
      <div className="flex flex-col gap-4">
        {!editing && overdue > 0 && <p>Total atrasado: {money(overdue)}</p>}
        <Field label="Data do pagamento">
          <input
            type="date"
            className={inputStyle}
            value={flip(date)}
            onChange={(e) => setDate(flip(e.target.value))}
          />
        </Field>
        <Field label="Valor recebido, sem multa e juros">
          <MoneyInput value={amount} onChange={setAmount} />
        </Field>
        <Field label="Multa e juros, se cobrou (não abate o contrato)">
          <MoneyInput value={fee} onChange={setFee} />
        </Field>

        <dl aria-live="polite" className="rounded-lg bg-paper px-4 py-2">
          {result ? (
            <>
              {balance < 0 && <Row label="Crédito que será usado">{money(-balance)}</Row>}
              <Row label="Parcelas quitadas">
                {result.installments === 0
                  ? "Nenhuma"
                  : result.installments === 1
                  ? `${first}ª`
                  : `${first}ª à ${first + result.installments - 1}ª`}
              </Row>
              {result.balance < 0 && <Row label="Fica de crédito">{money(-result.balance)}</Row>}
              {result.balance > 0 && <Row label="Saldo avulso a pagar">{money(result.balance)}</Row>}
            </>
          ) : (
            <Row label="Resultado">{error}</Row>
          )}
        </dl>
      </div>
    </Modal>
  );
}
