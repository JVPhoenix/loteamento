import { twMerge } from "tailwind-merge";
import { ExpireIcon } from "../utils/Icons";
import { ClientsDataInterface } from "@/types";
import { describeRules, isPaidOff, overdueAmount, overdueInstallments } from "@/utils/contract";

export default function ClientCheckExpire({ data }: { data: ClientsDataInterface }) {
  const paidOff = isPaidOff(data);
  const overdue = overdueInstallments(data);
  // Contrato especial só tem a situação calculada quando as regras dele estão preenchidas
  const uncalculated = !data.standard && !describeRules(data.rules).length;
  const [one, many] =
    (data.rules?.interval ?? 1) > 1 ? ["Parcela ATRASADA", "Parcelas ATRASADAS"] : ["Mês ATRASADO", "Meses ATRASADOS"];

  return (
    <div className="flex flex-col w-full m-auto items-center gap-2 py-3 response:px-0">
      <div className="flex items-center response:p-0">
        <ExpireIcon
          className={twMerge("fill-red-500", !overdue && "fill-blue-300", paidOff && "fill-green-300")}
          width={50}
          fill=""
          stroke="none"
        />
        <h1
          className={twMerge(
            "text-red-500 leading-tight",
            !overdue && "text-blue-300",
            paidOff && "text-green-300",
          )}
        >
          <b>Status: </b>
          {!data.status ? (
            "CLIENTE DESISTENTE"
          ) : uncalculated ? (
            "CLIENTE ESPECIAL"
          ) : paidOff ? (
            "QUITADO"
          ) : !overdue ? (
            "REGULAR - Em dias"
          ) : (
            <>
              VENCIDO <br />
              {overdue} <b>{overdue === 1 ? one : many}</b>
              <br />
              <b>Total: </b>
              {overdueAmount(data).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
            </>
          )}
        </h1>
      </div>
    </div>
  );
}
