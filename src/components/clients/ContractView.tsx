import { ClientsDataInterface } from "@/types";
import { ClientStatus, clientStatus, sortPayments, statusLabels } from "@/utils/client";
import {
  debtBalance,
  describeRules,
  financedPrice,
  installmentDueDate,
  nextInstallment,
  overdueAmount,
  overdueInstallments,
  paidInstallments,
} from "@/utils/contract";
import { ReactNode } from "react";
import { twMerge } from "tailwind-merge";
import { Card, linkButton, money, Row } from "../ui";

const statusColors: Record<ClientStatus, string> = {
  atrasado: "bg-red-100 text-red-800",
  regular: "bg-green-100 text-green-900",
  quitado: "bg-blue-100 text-blue-900",
  especial: "bg-yellow-100 text-yellow-900",
  desistente: "bg-gray-200 text-gray-800",
};

export const StatusBadge = ({ status }: { status: ClientStatus }) => (
  <span className={twMerge("whitespace-nowrap rounded-full px-3 py-1 text-sm font-bold", statusColors[status])}>
    {statusLabels[status]}
  </span>
);

const Figure = ({ label, value, detail }: { label: string; value: string; detail?: string }) => (
  <div className="rounded-lg bg-paper p-4">
    <p className="text-sm text-gray-300">{label}</p>
    <p className="text-2xl font-bold">{value}</p>
    {detail && <p className="text-sm">{detail}</p>}
  </div>
);

interface ContractViewInterface {
  client: ClientsDataInterface;
  actions?: ReactNode; // botões do painel
  obsAction?: ReactNode;
  rulesAction?: ReactNode;
  paymentAction?: (index: number) => ReactNode;
  receiptAction?: (index: number) => ReactNode;
}

// O contrato completo, igual para o cliente e para o painel
export default function ContractView(props: ContractViewInterface) {
  const { client, actions, obsAction, rulesAction, paymentAction, receiptAction } = props;
  const status = clientStatus(client);
  const calculated = status === "atrasado" || status === "regular";
  const overdue = overdueInstallments(client);
  const next = calculated ? nextInstallment(client) : null;
  const paid = paidInstallments(client.paymentList);
  const payments = sortPayments(client.paymentList);
  const rules = describeRules(client.rules);
  const { plan } = client;

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-2xl font-bold">{client.name}</h2>
            <p className="text-gray-300">
              Contrato {client.contractNumber} · {client.lote}
            </p>
          </div>
          <StatusBadge status={status} />
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {status === "atrasado" ? (
            <Figure
              label="Total atrasado"
              value={money(overdueAmount(client))}
              detail={`${overdue} ${overdue === 1 ? "parcela" : "parcelas"}`}
            />
          ) : (
            next && (
              <Figure
                label="Próxima parcela"
                value={money(next.amount)}
                detail={`Vence em ${next.dueDate.toLocaleDateString("pt-BR")}`}
              />
            )
          )}
          {plan > 0 && <Figure label="Saldo devedor" value={money(debtBalance(client))} />}
          {plan > 0 && <Figure label="Parcelas pagas" value={`${paid} de ${plan}`} />}
        </div>
        {actions}
      </Card>

      {/* O servidor não manda a observação para o cliente */}
      {(client.obs || obsAction) && (
        <Card title="Observação (só a equipe vê)">
          <p className="whitespace-pre-wrap">{client.obs || "Nenhuma."}</p>
          {obsAction}
        </Card>
      )}

      {(rules.length > 0 || rulesAction) && (
        <Card title="Regras deste contrato">
          {rules.length ? (
            <ul className="list-disc pl-5">
              {rules.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
          ) : (
            <p>Contrato comum, sem regras próprias.</p>
          )}
          {rulesAction}
        </Card>
      )}

      <div className="grid items-start gap-4 md:grid-cols-2">
        <Card title="Contrato">
          <dl>
            <Row label="Etapa">{client.phase}ª</Row>
            <Row label="Lote">{client.lote}</Row>
            <Row label="Tamanho">{client.dimension}</Row>
            <Row label="Plano">
              {plan === 0 ? "À vista" : `${plan}x de ${money(financedPrice(client) / plan)}`}
            </Row>
            <Row label="Valor total">{money(plan === 0 ? client.price : client.price * 1.1)}</Row>
            {plan > 0 && (
              <>
                <Row label="Entrada">{money(client.entrance || client.price * 0.1)}</Row>
                <Row label="1ª parcela">{installmentDueDate(client, 1).toLocaleDateString("pt-BR")}</Row>
                <Row label="Vencimento">
                  Dia {client.rules?.dueDay || Number(client.startDate.split("-")[0])}
                </Row>
              </>
            )}
          </dl>
          {/^https?:\/\//.test(client.digitalContract) && (
            <a className={linkButton} href={client.digitalContract} target="_blank" rel="noreferrer">
              Abrir contrato digital
            </a>
          )}
        </Card>

        <Card title="Cliente">
          <dl>
            <Row label="CPF">{client.cpf}</Row>
            <Row label="Nascimento">{client.birth.replaceAll("-", "/")}</Row>
            <Row label="Telefone">{client.phone}</Row>
            <Row label="Endereço">{client.address}</Row>
            {client.details?.nationality && <Row label="Nacionalidade">{client.details.nationality}</Row>}
            {client.details?.job && <Row label="Profissão">{client.details.job}</Row>}
            {client.details?.document && <Row label="Documento">{client.details.document}</Row>}
            {client.details?.secondName && <Row label="2º comprador">{client.details.secondName}</Row>}
          </dl>
        </Card>
      </div>

      {client.receipts.length > 0 && (
        <Card title="Valores recebidos">
          <ul>
            {client.receipts
              .map((receipt, index) => (
                <li key={index} className="flex flex-wrap justify-between gap-x-4 border-b border-line py-2">
                  <span>
                    {receipt.date.replaceAll("-", "/")} ·{" "}
                    {receipt.installments === 1 ? "1 parcela" : `${receipt.installments} parcelas`}
                    {receipt.fee > 0 && ` · mais ${money(receipt.fee)} de multa e juros`}
                  </span>
                  <span className="flex flex-wrap items-center gap-x-4">
                    <b>{money(receipt.amount)}</b>
                    {receiptAction?.(index)}
                  </span>
                </li>
              ))
              .reverse()}
          </ul>
        </Card>
      )}

      {plan > 0 && (
        <Card title="Parcelas pagas">
          {payments.length ? (
            <ol className="columns-1 gap-8 sm:columns-2 xl:columns-3">
              {payments.map((date, index) => (
                <li
                  key={index}
                  className="flex min-h-11 break-inside-avoid items-center justify-between gap-2 border-b border-line"
                >
                  <span>
                    <b>{index + 1}ª</b> paga em {date.replaceAll("-", "/")}
                  </span>
                  {paymentAction?.(index)}
                </li>
              ))}
            </ol>
          ) : (
            <p>Nenhuma parcela paga ainda.</p>
          )}
        </Card>
      )}
    </div>
  );
}
