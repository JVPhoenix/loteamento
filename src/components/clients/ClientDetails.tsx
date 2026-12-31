import { useClientsData } from "@/context/ClientsDataContext";
import { useSession } from "@/context/SessionContext";
import { ClientsDataInterface, PageSelector } from "@/types";
import { paymentListToSave, sortPayments } from "@/utils/client";
import { cleanRules, ContractRules, isPaidOff, isValidRules } from "@/utils/contract";
import { send } from "@/utils/request";
import Link from "next/link";
import { useState } from "react";
import { Field, inputStyle, linkButton, Modal, money, primaryButton, secondaryButton } from "../ui";
import ContractRulesForm from "./ContractRulesForm";
import ContractView from "./ContractView";
import PaymentModal from "./PaymentModal";

type Action =
  | { type: "pay" | "undo" | "access" | "obs" | "rules" | "close" | "reopen" }
  | { type: "editPayment" | "removePayment"; index: number };

const toIso = (date: string) => date.split("-").reverse().join("-");

// Contrato com as ações do painel
export default function ClientDetails({ client }: { client: ClientsDataInterface }) {
  const { saveClient, sendPayment } = useClientsData();
  const { isManager, isAdmin } = useSession();
  const payments = sortPayments(client.paymentList);

  const [action, setAction] = useState<Action | null>(null);
  const [date, setDate] = useState("");
  const [obs, setObs] = useState("");
  const [rules, setRules] = useState<ContractRules>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const open = (next: Action) => {
    setError("");
    setObs(client.obs ?? "");
    setRules(client.rules ?? {});
    setDate(next.type === "editPayment" ? toIso(payments[next.index]) : "");
    setAction(next);
  };

  const lastReceipt = client.receipts.at(-1);
  // Parcelas de um recebimento só mudam desfazendo o recebimento
  const fromReceipt = (date: string) => client.receipts.some((receipt) => receipt.installments && receipt.date === date);

  const run = async (request: () => Promise<string>) => {
    setBusy(true);
    const failure = await request();
    setBusy(false);
    setError(failure);
    if (!failure) setAction(null);
  };

  const save = (change: Parameters<typeof saveClient>[0]) => run(() => saveClient(change));

  const modal = (title: string, confirmLabel: string, onConfirm: () => void, content: React.ReactNode, danger = false) => (
    <Modal
      title={title}
      confirmLabel={confirmLabel}
      onConfirm={onConfirm}
      onClose={() => setAction(null)}
      busy={busy}
      error={error}
      danger={danger}
    >
      {content}
    </Modal>
  );

  const dateField = (
    <Field label="Data do pagamento">
      <input type="date" className={inputStyle} value={date} onChange={(e) => setDate(e.target.value)} />
    </Field>
  );
  const savePayments = (list: string[]) => save({ id: client.id, paymentList: paymentListToSave(list) });
  const withDate = (change: () => void) => (date ? change() : setError("Informe a data do pagamento"));

  return (
    <>
      <ContractView
        client={client}
        actions={
          isManager &&
          (client.status ? (
            <div className="flex flex-wrap gap-3">
              {!isPaidOff(client) && (
                <button type="button" className={primaryButton} onClick={() => open({ type: "pay" })}>
                  Registrar pagamento
                </button>
              )}
              <Link className={secondaryButton} href={`${PageSelector.AdminContract}?id=${client.id}`}>
                Gerar contrato em PDF
              </Link>
              <button type="button" className={secondaryButton} onClick={() => open({ type: "close" })}>
                Encerrar contrato
              </button>
              <button type="button" className={secondaryButton} onClick={() => open({ type: "access" })}>
                Cliente esqueceu a senha
              </button>
            </div>
          ) : (
            isAdmin && (
              <button type="button" className={`${secondaryButton} self-start`} onClick={() => open({ type: "reopen" })}>
                Reativar contrato
              </button>
            )
          ))
        }
        obsAction={
          isManager && (
            <button type="button" className={`${linkButton} self-start`} onClick={() => open({ type: "obs" })}>
              {client.obs ? "Editar observação" : "Adicionar observação"}
            </button>
          )
        }
        rulesAction={
          isManager && (
            <button type="button" className={`${linkButton} self-start`} onClick={() => open({ type: "rules" })}>
              Editar regras
            </button>
          )
        }
        receiptAction={
          isManager &&
          client.status && (
            <button type="button" className={`${linkButton} self-start`} onClick={() => open({ type: "undo" })}>
              Desfazer o último recebimento
            </button>
          )
        }
        paymentAction={(index) =>
          isManager &&
          !fromReceipt(payments[index]) && (
            <span className="flex gap-3 text-sm">
              <button
                type="button"
                className={linkButton}
                aria-label={`Editar a data da ${index + 1}ª parcela`}
                onClick={() => open({ type: "editPayment", index })}
              >
                Editar
              </button>
              {isAdmin && (
                <button
                  type="button"
                  className={linkButton}
                  aria-label={`Apagar o pagamento da ${index + 1}ª parcela`}
                  onClick={() => open({ type: "removePayment", index })}
                >
                  Apagar
                </button>
              )}
            </span>
          )
        }
      />

      {action?.type === "pay" && <PaymentModal client={client} onClose={() => setAction(null)} />}
      {action?.type === "undo" &&
        lastReceipt &&
        modal(
          "Desfazer este recebimento?",
          "Desfazer",
          () => run(() => sendPayment("DELETE", { id: client.id, receipts: client.receipts.length })),
          <p>
            O recebimento de {money(lastReceipt.amount)} em {lastReceipt.date.replaceAll("-", "/")} é apagado, as
            parcelas dele voltam a ficar em aberto e o saldo volta ao que era.
          </p>,
          true,
        )}
      {action?.type === "access" &&
        modal(
          "Reiniciar o acesso do cliente?",
          "Reiniciar acesso",
          () => run(() => send("/api/acesso", "DELETE", { cpf: client.cpf })),
          <p>
            {client.name} volta a entrar com o CPF e a data de nascimento (só números), e escolhe uma senha nova.
          </p>,
        )}
      {action?.type === "editPayment" &&
        modal(
          `Data da ${action.index + 1}ª parcela`,
          "Salvar",
          () => withDate(() => savePayments(payments.map((old, i) => (i === action.index ? toIso(date) : old)))),
          dateField,
        )}
      {action?.type === "removePayment" &&
        modal(
          "Apagar este pagamento?",
          "Apagar",
          () => savePayments(payments.filter((_, i) => i !== action.index)),
          <p>
            O pagamento de {payments[action.index]?.replaceAll("-", "/")} sai da lista, e a parcela volta a ficar em
            aberto.
          </p>,
          true,
        )}
      {action?.type === "obs" &&
        modal(
          "Observação",
          "Salvar",
          () => save({ id: client.id, obs: obs.trim() || null }),
          <Field label="Texto (vazio apaga a observação)">
            <textarea className={inputStyle} rows={5} value={obs} onChange={(e) => setObs(e.target.value)} />
          </Field>,
        )}
      {action?.type === "rules" &&
        modal(
          "Regras do contrato",
          "Salvar",
          () =>
            isValidRules(rules)
              ? save({ id: client.id, rules: cleanRules(rules) })
              : setError("Há um campo incompleto ou inválido"),
          <ContractRulesForm rules={rules} onChange={setRules} />,
        )}
      {action?.type === "close" &&
        modal(
          "Encerrar este contrato?",
          "Encerrar contrato",
          () => save({ id: client.id, status: false }),
          <p>
            {client.name} passa a desistente, e o lote volta a ficar livre no mapa. Se o lote for dividido com outro
            contrato ativo, ele continua vendido.
          </p>,
          true,
        )}
      {action?.type === "reopen" &&
        modal(
          "Reativar este contrato?",
          "Reativar",
          () => save({ id: client.id, status: true }),
          <p>O lote volta a ficar vendido. Se ele já estiver com outra pessoa, a reativação é recusada.</p>,
        )}
    </>
  );
}
