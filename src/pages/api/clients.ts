import { MANAGERS, requireRole, STAFF } from "@/server/auth";
import { db } from "@/server/db";
import { ConflictError, RequestError } from "@/server/errors";
import { handler } from "@/server/handler";
import { recordChange } from "@/server/history";
import { releaseLotes, retakeLotes } from "@/server/lotes";
import { UserRoles } from "@/types";
import { isValidRules, paidInstallments } from "@/utils/contract";
import { cleanDetails, isValidDetails } from "@/utils/contractDocument";
import { paymentDateError } from "@/utils/payment";

const isPaymentList = (list: unknown): list is string[] =>
  Array.isArray(list) && list.length > 0 && list.every((date) => date === "" || /^\d{2}-\d{2}-\d{4}$/.test(date));

export default handler({
  GET: async (req) => {
    // As duas consultas juntas, para esperar menos. Sem permissão, nada é enviado.
    const [, clients] = await Promise.all([requireRole(req, STAFF), db.clients.findMany()]);
    return clients;
  },

  PUT: async (req) => {
    const user = await requireRole(req, MANAGERS);
    const { id, obs, status, rules, paymentList, receipts, details } = req.body ?? {};
    if (
      typeof id !== "string" ||
      (obs != null && typeof obs !== "string") ||
      (status !== undefined && typeof status !== "boolean") ||
      (rules != null && !isValidRules(rules)) ||
      (details !== undefined && !isValidDetails(details)) ||
      (paymentList !== undefined && !isPaymentList(paymentList))
    ) {
      throw new RequestError(400, "Dados inválidos");
    }
    // Reativar um cliente é exclusivo dos administradores
    if (status === true && user.role !== UserRoles.Admins) {
      throw new RequestError(403, "Só um administrador pode reativar um contrato");
    }

    return db.$transaction(async (tx) => {
      const before = await tx.clients.findUnique({ where: { id } });
      if (!before) throw new RequestError(404, "Contrato não encontrado");
      // As regras têm o saldo e a lista tem as parcelas: salvar uma tela antiga apagaria um pagamento novo
      if ((rules !== undefined || paymentList) && receipts !== before.receipts.length) {
        throw new ConflictError("Este contrato recebeu outro pagamento. Atualize a página e confira.");
      }
      if (paymentList) {
        // Datas antigas com erro continuam aceitas, para não impedir a correção das outras
        const added = paymentList.filter((date: string) => date && !before.paymentList.includes(date));
        const error = added.map((date: string) => paymentDateError(date)).find(Boolean);
        if (error) throw new RequestError(400, error);
        if (paidInstallments(paymentList) > paidInstallments(before.paymentList)) {
          throw new RequestError(400, "Registre o pagamento com o valor recebido");
        }
        if (paidInstallments(paymentList) < paidInstallments(before.paymentList) && user.role !== UserRoles.Admins) {
          throw new RequestError(403, "Só um administrador pode apagar esta parcela");
        }
      }
      const client = await tx.clients.update({
        where: { id },
        data: { obs, status, rules, paymentList, details: details && cleanDetails(details) },
      });

      await recordChange(tx, user, before, client);

      // Status vazio é de cadastros antigos e vale como ativo
      const wasActive = before.status !== false;
      if (status === false && wasActive) await releaseLotes(tx, client);
      if (status === true && !wasActive) await retakeLotes(tx, client);
      return client;
    });
  },
});
