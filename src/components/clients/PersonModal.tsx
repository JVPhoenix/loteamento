import { useClientsData } from "@/context/ClientsDataContext";
import { useSession } from "@/context/SessionContext";
import { ClientsDataInterface } from "@/types";
import { digits } from "@/utils/login";
import {
  contractOnlyFields,
  personChange,
  PersonChange,
  PersonErrors,
  personErrors,
  PersonKey,
} from "@/utils/person";
import { maskCpf, maskPhone } from "@/utils/sale";
import { InputHTMLAttributes, useState } from "react";
import { Check, Disclosure, Field, inputStyle, Modal } from "../ui";

const flip = (date: string) => date.split("-").reverse().join("-");

// Os dados são mostrados como estão salvos. A máscara só entra quando alguém digita.
const toForm = ({ details, ...client }: ClientsDataInterface): Required<PersonChange> => ({
  name: client.name,
  cpf: client.cpf,
  birth: client.birth,
  phone: client.phone,
  address: client.address,
  digitalContract: client.digitalContract ?? "",
  nationality: details?.nationality ?? "",
  job: details?.job ?? "",
  document: details?.document ?? "",
  secondName: details?.secondName ?? "",
  secondDetails: details?.secondDetails ?? "",
});

export default function PersonModal({ client, onClose }: { client: ClientsDataInterface; onClose: () => void }) {
  const { clientsData, savePerson } = useClientsData();
  const { isAdmin } = useSession();
  const [saved] = useState(() => toForm(client));
  const [form, setForm] = useState(saved);
  const [everyContract, setEveryContract] = useState(true);
  const [errors, setErrors] = useState<PersonErrors>({});
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

  const change = personChange(saved, form);
  const others = (clientsData ?? []).filter(
    ({ id, cpf, birth }) =>
      id !== client.id && digits(cpf) === digits(client.cpf) && digits(birth) === digits(client.birth),
  );
  const isShared = Object.keys(change).some((key) => !(contractOnlyFields as string[]).includes(key));

  const edit = (key: PersonKey, value: string) => {
    setForm({ ...form, [key]: value });
    setErrors({ ...errors, [key]: undefined });
    setFailure("");
  };

  const confirm = async () => {
    const invalid = personErrors(change);
    setErrors(invalid);
    if (Object.keys(invalid).length) return setFailure("Confira os campos marcados");
    if (!Object.keys(change).length) return setFailure("Nenhum dado foi mudado");
    setBusy(true);
    const problem = await savePerson({ id: client.id, change, everyContract: everyContract && others.length > 0 });
    setBusy(false);
    setFailure(problem);
    if (!problem) onClose();
  };

  const field = (key: PersonKey, label: string, props: InputHTMLAttributes<HTMLInputElement> = {}, mask = (v: string) => v) => (
    <Field label={label} error={errors[key]}>
      <input
        className={inputStyle}
        autoComplete="off"
        value={form[key]}
        {...props}
        onChange={(e) => edit(key, mask(e.target.value))}
      />
    </Field>
  );

  return (
    <Modal title="Editar dados do cliente" confirmLabel="Salvar" onConfirm={confirm} onClose={onClose} busy={busy} error={failure}>
      <div className="flex flex-col gap-4">
        {field("name", "Nome completo")}
        <div className="grid gap-4 sm:grid-cols-2">
          {field("cpf", "CPF", { inputMode: "numeric", disabled: !isAdmin }, maskCpf)}
          {field("birth", "Data de nascimento", { type: "date", value: flip(form.birth), disabled: !isAdmin }, flip)}
        </div>
        {!isAdmin && (
          <p className="-mt-2 text-sm text-gray-300">Só um administrador muda o CPF e o nascimento, porque são o acesso do cliente.</p>
        )}
        {(change.cpf ?? change.birth) !== undefined && (
          <p role="status" className="-mt-2 text-sm text-gray-300">
            {others.length > 0 && !everyContract
              ? "Este contrato sai do acesso atual do cliente, que continua valendo para os outros. Para ver este, ele entra com o CPF e o nascimento salvos aqui."
              : "O acesso do cliente acompanha a mudança: ele entra com o CPF salvo aqui e a mesma senha. No primeiro acesso, a senha é este nascimento."}
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          {field("phone", "Telefone", { inputMode: "tel" }, maskPhone)}
          {field("document", "RG ou CNH")}
          {field("nationality", "Nacionalidade")}
          {field("job", "Profissão")}
        </div>
        {field("address", "Endereço")}
        {field("digitalContract", "Link do contrato digital", { inputMode: "url", placeholder: "https://" })}
        <Disclosure label="Segundo comprador" open={!!saved.secondName}>
          <div className="flex flex-col gap-4">
            {field("secondName", "Nome completo do 2º comprador")}
            <Field label="Dados do 2º comprador" error={errors.secondDetails}>
              <textarea
                className={inputStyle}
                rows={3}
                value={form.secondDetails}
                onChange={(e) => edit("secondDetails", e.target.value)}
              />
            </Field>
          </div>
        </Disclosure>
        {others.length > 0 && isShared && (
          <div className="rounded-lg bg-paper p-3">
            <Check
              label={`Mudar também em ${others.length === 1 ? "outro contrato" : `outros ${others.length} contratos`} desta pessoa`}
              checked={everyContract}
              onChange={setEveryContract}
            />
            <p className="mt-1 pl-7 text-sm text-gray-300">
              {others.map(({ contractNumber }) => contractNumber).join(", ")}. O link do contrato e o segundo comprador mudam
              só neste.
            </p>
          </div>
        )}
      </div>
    </Modal>
  );
}
