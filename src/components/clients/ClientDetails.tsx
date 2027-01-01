import { useClientsData } from "@/context/ClientsDataContext";
import { useSession } from "@/context/SessionContext";
import { ClientsDataInterface, PageSelector } from "@/types";
import { chargeLink } from "@/utils/charge";
import { digitalFile, paymentListToSave, sortPayments } from "@/utils/client";
import { cleanRules, ContractRules, isPaidOff, isValidRules } from "@/utils/contract";
import { paymentDateError } from "@/utils/payment";
import { receiptOfPayments } from "@/utils/receipts";
import { send } from "@/utils/request";
import {
  Banknote,
  CircleX,
  ExternalLink,
  FileCheck,
  FileDown,
  KeyRound,
  MessageCircle,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { twMerge } from "tailwind-merge";
import {
  dangerTone,
  Field,
  iconButton,
  inputStyle,
  Modal,
  money,
  primaryButton,
  secondaryButton,
  smallButton,
} from "../ui";
import ContractRulesForm from "./ContractRulesForm";
import ContractView from "./ContractView";
import HistoryCard from "./HistoryCard";
import PaymentModal from "./PaymentModal";
import PersonModal from "./PersonModal";
import SettlementModal from "./SettlementModal";

type Action =
  | { type: "pay" | "person" | "access" | "obs" | "rules" | "settlement" | "close" | "reopen" }
  | { type: "editPayment" | "removePayment" | "editReceipt" | "removeReceipt"; index: number };

const toIso = (date: string) => date.split("-").reverse().join("-");

// Contrato com as ações do painel
export default function ClientDetails({ client }: { client: ClientsDataInterface }) {
  const { saveClient, sendPayment } = useClientsData();
  const { isManager, isAdmin } = useSession();
  const payments = sortPayments(client.paymentList);
  const charge = chargeLink(client);
  const settlement = digitalFile(client.digitalSettlement);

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

  // Parcela que veio de um recebimento com valor é corrigida pelo recebimento, que refaz a conta
  const owners = receiptOfPayments(payments, client.receipts);
  const removing = action?.type === "removeReceipt" ? client.receipts[action.index] : undefined;

  const editButtons = (label: string, onEdit: () => void, onRemove?: () => void) => (
    <span className="flex gap-2 py-1">
      <button type="button" className={iconButton} aria-label={`Editar ${label}`} title="Editar" onClick={onEdit}>
        <Pencil size={16} />
      </button>
      {onRemove && (
        <button
          type="button"
          className={twMerge(iconButton, dangerTone)}
          aria-label={`Apagar ${label}`}
          title="Apagar"
          onClick={onRemove}
        >
          <Trash2 size={16} />
        </button>
      )}
    </span>
  );
  const receiptButtons = (index: number, label: string) =>
    isManager &&
    client.status &&
    editButtons(
      label,
      () => open({ type: "editReceipt", index }),
      () => open({ type: "removeReceipt", index }),
    );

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
  const savePayments = (list: string[]) => 
    save({ id: client.id, receipts: client.receipts.length, paymentList: paymentListToSave(list) });
  const withDate = (change: () => void) => {
    const problem = paymentDateError(date && toIso(date));
    return problem ? setError(problem) : change();
  };

  return (
    <>
      <ContractView
        client={client}
        actions={
          isManager &&
          (client.status ? (
            <div className="grid gap-3 sm:flex sm:flex-wrap">
              {!isPaidOff(client) && (
                <button type="button" className={primaryButton} onClick={() => open({ type: "pay" })}>
                  <Banknote size={18} /> Registrar pagamento
                </button>
              )}
              {charge && (
                <a className={secondaryButton} href={charge} target="_blank" rel="noreferrer">
                  <MessageCircle size={18} /> Cobrar pelo WhatsApp
                </a>
              )}
              {/* Documento que já está guardado em arquivo não é gerado de novo */}
              {!digitalFile(client.digitalContract) && (
                <Link className={secondaryButton} href={`${PageSelector.AdminContract}?id=${client.id}`}>
                  <FileDown size={18} /> Gerar contrato em PDF
                </Link>
              )}
              {settlement ? (
                <a className={secondaryButton} href={settlement} target="_blank" rel="noreferrer">
                  <ExternalLink size={18} /> Abrir recibo de quitação
                </a>
              ) : (
                isPaidOff(client) && (
                  <button type="button" className={secondaryButton} onClick={() => open({ type: "settlement" })}>
                    <FileCheck size={18} /> Gerar recibo de quitação
                  </button>
                )
              )}
              <button type="button" className={secondaryButton} onClick={() => open({ type: "access" })}>
                <KeyRound size={18} /> Cliente esqueceu a senha
              </button>
              <button
                type="button"
                className={twMerge(secondaryButton, dangerTone)}
                onClick={() => open({ type: "close" })}
              >
                <CircleX size={18} /> Encerrar contrato
              </button>
            </div>
          ) : (
            isAdmin && (
              <button type="button" className={`${secondaryButton} self-start`} onClick={() => open({ type: "reopen" })}>
                <RotateCcw size={18} /> Reativar contrato
              </button>
            )
          ))
        }
        personAction={
          isAdmin && (
            <button type="button" className={smallButton} onClick={() => open({ type: "person" })}>
              <Pencil size={16} /> Editar
              <span className="sr-only">dados do cliente</span>
            </button>
          )
        }
        obsAction={
          isManager && (
            <button type="button" className={smallButton} onClick={() => open({ type: "obs" })}>
              {client.obs ? <Pencil size={16} /> : <Plus size={16} />}
              {client.obs ? "Editar" : "Adicionar"}
              <span className="sr-only">observação</span>
            </button>
          )
        }
        rulesAction={
          isManager && (
            <button type="button" className={smallButton} onClick={() => open({ type: "rules" })}>
              <Pencil size={16} /> Editar
              <span className="sr-only">regras</span>
            </button>
          )
        }
        receiptAction={(index) =>
          receiptButtons(index, `o recebimento de ${client.receipts[index].date.replaceAll("-", "/")}`)
        }
        paymentAction={(index) => {
          const receipt = owners[index];
          if (receipt !== undefined) return receiptButtons(receipt, `o pagamento da ${index + 1}ª parcela`);
          return (
            isManager &&
            editButtons(
              `o pagamento da ${index + 1}ª parcela`,
              () => open({ type: "editPayment", index }),
              isAdmin ? () => open({ type: "removePayment", index }) : undefined,
            )
          );
        }}
      />

      {isManager && <HistoryCard client={client} />}

      {action?.type === "person" && <PersonModal client={client} onClose={() => setAction(null)} />}
      {action?.type === "settlement" && <SettlementModal client={client} onClose={() => setAction(null)} />}
      {action?.type === "pay" && <PaymentModal client={client} onClose={() => setAction(null)} />}
      {action?.type === "editReceipt" && (
        <PaymentModal client={client} receipt={action.index} onClose={() => setAction(null)} />
      )}
      {action?.type === "removeReceipt" &&
        removing &&
        modal(
          "Apagar este pagamento?",
          "Apagar",
          () =>
            run(() =>
              sendPayment("DELETE", { id: client.id, receipts: client.receipts.length, index: action.index }),
            ),
          <p>
            O recebimento de {money(removing.amount)} em {removing.date.replaceAll("-", "/")} é apagado
            {removing.installments > 1
              ? `, e as ${removing.installments} parcelas dele voltam a ficar em aberto.`
              : removing.installments
              ? ", e a parcela dele volta a ficar em aberto."
              : ", e o valor sai do saldo do contrato."}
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
              ? save({ id: client.id, receipts: client.receipts.length, rules: cleanRules(rules) })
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
