import { ClientsDataInterface } from "@/types";
import type { SettlementForm } from "@/utils/contractDocument";
import { loadFile, loadTemplate, savePdf, todayIso } from "@/utils/pdfFiles";
import { useState } from "react";
import { Field, inputStyle, Modal } from "../ui";

export default function SettlementModal({ client, onClose }: { client: ClientsDataInterface; onClose: () => void }) {
  const [form, setForm] = useState<SettlementForm>(() => ({
    date: todayIso(),
    nationality: client.details?.nationality ?? "",
    job: client.details?.job ?? "",
    document: client.details?.document ?? "",
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const confirm = async () => {
    if (!form.date) return setError("Informe a data do recibo");
    setBusy(true);
    setError("");
    try {
      // O gerador de PDF é grande e só é carregado aqui
      const [{ settlement }, regular, bold, logo, { createSettlementPdf }] = await Promise.all([
        loadTemplate(client.phase),
        loadFile("arimo.ttf"),
        loadFile("arimo-bold.ttf"),
        loadFile("recibo-logo.png"),
        import("@/utils/settlementPdf"),
      ]);
      if (!settlement) throw new Error("O modelo do recibo de quitação ainda não foi cadastrado");
      const pdf = await createSettlementPdf(settlement, client, form, { regular, bold, logo });
      savePdf(pdf, `Recibo de Quitação - Contrato ${client.contractNumber}.pdf`);
      onClose();
    } catch (failure) {
      console.error(failure);
      setError(failure instanceof Error && failure.message ? failure.message : "Não foi possível gerar o recibo");
      setBusy(false);
    }
  };

  const field = (key: keyof SettlementForm, label: string, placeholder = "", type = "text") => (
    <Field label={label}>
      <input
        type={type}
        className={inputStyle}
        placeholder={placeholder}
        value={form[key]}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
      />
    </Field>
  );

  return (
    <Modal
      title="Gerar recibo de quitação"
      confirmLabel="Baixar em PDF"
      onConfirm={confirm}
      onClose={onClose}
      busy={busy}
      error={error}
    >
      <div className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          {field("date", "Data do recibo", "", "date")}
          {field("document", "RG ou CNH (opcional)", "RG 0000000 SSP/PI")}
          {field("nationality", "Nacionalidade", "brasileiro ou brasileira")}
          {field("job", "Profissão")}
        </div>
        <p className="text-sm text-gray-300">
          O nome, o CPF e o endereço vêm do cadastro. Sem nacionalidade ou profissão, sai uma linha em branco para
          completar à caneta.
        </p>
      </div>
    </Modal>
  );
}
