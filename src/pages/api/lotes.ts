import { firstName, getUser, MANAGERS, requireRole, STAFF } from "@/server/auth";
import { db } from "@/server/db";
import { ConflictError, RequestError } from "@/server/errors";
import { handler } from "@/server/handler";
import { LotesStatus } from "@/types";

const PUBLIC_FIELDS = { id: true, value: true, label: true, price: true, size: true, phase: true, situation: true };
const text = (value: unknown) => (typeof value === "string" ? value.trim().slice(0, 200) : "");

export default handler({
  // O público vê os lotes, mas não quem reservou
  GET: async (req) => {
    const user = await getUser(req);
    const isStaff = !!user && !user.mustChange && (STAFF as string[]).includes(user.role);
    return isStaff ? db.lotes.findMany() : db.lotes.findMany({ select: PUBLIC_FIELDS });
  },

  // Reservar, editar a reserva ou removê-la. Vender é em /api/vendas.
  PUT: async (req) => {
    const user = await requireRole(req, STAFF);
    const { id, situation, reservedFor, reservedForContact } = req.body ?? {};
    if (typeof id !== "string" || ![LotesStatus.Free, LotesStatus.Blocked].includes(situation)) {
      throw new RequestError(400, "Reserva inválida");
    }
    const reserving = situation === LotesStatus.Blocked;
    if (reserving && !text(reservedFor)) throw new RequestError(400, "Informe o nome do interessado");

    return db.$transaction(async (tx) => {
      const lote = await tx.lotes.findUnique({ where: { id } });
      if (!lote) throw new RequestError(404, "Lote não encontrado");
      if (lote.situation === LotesStatus.Sold) throw new ConflictError("Este lote já foi vendido");
      const reserved = lote.situation === LotesStatus.Blocked;
      if (reserved && lote.reservedBy !== firstName(user) && !(MANAGERS as string[]).includes(user.role)) {
        throw new RequestError(403, "Esta reserva é de outra pessoa");
      }

      return tx.lotes.update({
        where: { id },
        data: reserving
          ? {
              situation,
              reservedFor: text(reservedFor),
              reservedForContact: text(reservedForContact),
              reservedBy: reserved ? lote.reservedBy : firstName(user),
              reservedDate: reserved ? lote.reservedDate : new Date().toISOString(),
            }
          : { situation, reservedBy: null, reservedFor: "", reservedForContact: "", reservedDate: null },
      });
    });
  },
});
