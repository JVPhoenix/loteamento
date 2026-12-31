import LoteSelect from "@/components/lotes/LoteSelect";
import LotesMap from "@/components/lotes/LotesMap";
import {
  Card,
  dangerTone,
  Field,
  inputStyle,
  Modal,
  money,
  PageTitle,
  PhaseTabs,
  primaryButton,
  Row,
  secondaryButton,
} from "@/components/ui";
import { useLotesData } from "@/context/LotesDataContext";
import { useSession } from "@/context/SessionContext";
import { LotesDataInterface, LotesStatus, PageSelector } from "@/types";
import { maskPhone } from "@/utils/sale";
import { BookmarkPlus, BookmarkX, Handshake, Pencil } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/router";
import { useState } from "react";
import { twMerge } from "tailwind-merge";

const situations: Record<string, string> = {
  [LotesStatus.Free]: "Livre",
  [LotesStatus.Blocked]: "Reservado",
  [LotesStatus.Sold]: "Vendido",
};

function LoteDetails({ lote }: { lote: LotesDataInterface }) {
  const { saveLote } = useLotesData();
  const { firstName, isManager } = useSession();
  const [action, setAction] = useState<"reserve" | "release" | null>(null);
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const reserved = lote.situation === LotesStatus.Blocked;
  // Vendedor só mexe nas próprias reservas
  const canChange = isManager || !reserved || lote.reservedBy === firstName;

  const open = (next: "reserve" | "release") => {
    setError("");
    setName(reserved ? lote.reservedFor ?? "" : "");
    setContact(reserved ? lote.reservedForContact ?? "" : "");
    setAction(next);
  };

  const save = async (change: Omit<Parameters<typeof saveLote>[0], "id">) => {
    setBusy(true);
    const failure = await saveLote({ id: lote.id, ...change });
    setBusy(false);
    setError(failure);
    if (!failure) setAction(null);
  };

  const reserve = () => {
    if (!name.trim()) return setError("Informe o nome do interessado");
    save({
      reservedFor: name.trim(),
      reservedForContact: contact.trim(),
      ...(!reserved && {
        situation: LotesStatus.Blocked,
        reservedBy: firstName,
        reservedDate: new Date().toISOString(),
      }),
    });
  };

  return (
    <Card title={lote.label}>
      <dl>
        <Row label="Situação">{situations[lote.situation] ?? lote.situation}</Row>
        <Row label="Etapa">{lote.phase}ª</Row>
        <Row label="Tamanho">{lote.size}</Row>
        <Row label="Valor">{money(lote.price)}</Row>
        {lote.situation !== LotesStatus.Free && (
          <>
            <Row label={reserved ? "Reservado para" : "Comprador"}>{lote.reservedFor || "Não informado"}</Row>
            <Row label="Contato">{lote.reservedForContact || "Não informado"}</Row>
            <Row label={reserved ? "Reservado por" : "Vendido por"}>{lote.reservedBy || "Não informado"}</Row>
            {reserved && lote.reservedDate && (
              <Row label="Data da reserva">{new Date(lote.reservedDate).toLocaleDateString("pt-BR")}</Row>
            )}
          </>
        )}
      </dl>

      {lote.situation !== LotesStatus.Sold && (
        <div className="grid gap-3 sm:flex sm:flex-wrap">
          {isManager && (
            <Link className={primaryButton} href={`${PageSelector.AdminSale}?lote=${lote.id}`}>
              <Handshake size={18} /> Vender
            </Link>
          )}
          {canChange && (
            <button type="button" className={secondaryButton} onClick={() => open("reserve")}>
              {reserved ? <Pencil size={18} /> : <BookmarkPlus size={18} />}
              {reserved ? "Editar reserva" : "Reservar"}
            </button>
          )}
          {reserved && canChange && (
            <button type="button" className={twMerge(secondaryButton, dangerTone)} onClick={() => open("release")}>
              <BookmarkX size={18} /> Remover reserva
            </button>
          )}
        </div>
      )}

      {action === "reserve" && (
        <Modal
          title={reserved ? "Editar reserva" : "Reservar lote"}
          confirmLabel="Salvar"
          onConfirm={reserve}
          onClose={() => setAction(null)}
          busy={busy}
          error={error}
        >
          <div className="flex flex-col gap-4">
            <p>{lote.label}</p>
            <Field label="Nome do interessado">
              <input className={inputStyle} value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Telefone (opcional)">
              <input
                className={inputStyle}
                inputMode="tel"
                value={contact}
                onChange={(e) => setContact(maskPhone(e.target.value))}
              />
            </Field>
          </div>
        </Modal>
      )}
      {action === "release" && (
        <Modal
          title="Remover esta reserva?"
          confirmLabel="Remover reserva"
          onConfirm={() =>
            save({
              situation: LotesStatus.Free,
              reservedBy: null,
              reservedFor: "",
              reservedForContact: "",
              reservedDate: null,
            })
          }
          onClose={() => setAction(null)}
          busy={busy}
          error={error}
          danger
        >
          <p>
            {lote.label} volta a ficar livre, e a reserva de {lote.reservedFor || "nome não informado"} é apagada.
          </p>
        </Modal>
      )}
    </Card>
  );
}

export default function AdminLotes() {
  const { lotesData } = useLotesData();
  const { query, replace } = useRouter();
  const [chosenPhase, setPhase] = useState<1 | 2>(2);

  const selected = lotesData?.find(({ id }) => id === query.lote);
  const phase = selected ? (selected.phase === 1 ? 1 : 2) : chosenPhase;
  const lotes = (lotesData ?? []).filter((lote) => lote.phase === phase).sort((a, b) => a.value - b.value);
  const select = (lote?: LotesDataInterface) =>
    replace(`${PageSelector.AdminLotes}${lote ? `?lote=${lote.id}` : ""}`, undefined, {
      shallow: true,
      scroll: false,
    });

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 p-4 md:p-6">
      <PageTitle>Lotes</PageTitle>
      <h1 className="text-3xl font-bold text-yellow1">Lotes</h1>
      <div className="grid items-start gap-4 xl:grid-cols-[3fr_2fr]">
        <Card>
          <PhaseTabs
            phase={phase}
            onChange={(value) => {
              setPhase(value);
              select();
            }}
          />
          <LotesMap
            phase={phase}
            lotes={lotes}
            selectedIds={selected ? [selected.id] : []}
            onSelect={select}
            canSelect={() => true}
            showReserved
          />
        </Card>
        <div className="flex flex-col gap-4 xl:sticky xl:top-4">
          <Card>
            <Field label="Toque no mapa ou escolha na lista">
              <LoteSelect lotes={lotes} onSelect={select} />
            </Field>
          </Card>
          {selected && <LoteDetails key={selected.id} lote={selected} />}
        </div>
      </div>
    </div>
  );
}
