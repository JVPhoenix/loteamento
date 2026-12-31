import { Loading } from "@/components/Loading";
import {
  Avatar,
  Badge,
  Card,
  dangerTone,
  Field,
  iconButton,
  inputStyle,
  Modal,
  PageTitle,
  primaryButton,
  smallButton,
} from "@/components/ui";
import { UserRoles } from "@/types";
import { send } from "@/utils/request";
import { maskCpf } from "@/utils/sale";
import { IdCard, KeyRound, Trash2, UserCog, UserPlus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { twMerge } from "tailwind-merge";

interface Member {
  login: string;
  name: string;
  role: UserRoles;
  cpf: string | null;
  mustChange: boolean;
  self: boolean;
}

type Action = { type: "create" } | { type: "role" | "cpf" | "password" | "remove"; member: Member };

const roles = [
  { role: UserRoles.Admins, detail: "faz tudo" },
  { role: UserRoles.Employee, detail: "vende, recebe e edita contratos" },
  { role: UserRoles.Sales, detail: "consulta, simula e reserva" },
];

// No celular os três dividem a linha, sem ícone para caber
const rowButton = `${smallButton} flex-1 sm:flex-none [&>svg]:hidden sm:[&>svg]:block`;

export default function AdminTeam() {
  const [team, setTeam] = useState<Member[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [action, setAction] = useState<Action | null>(null);
  const [form, setForm] = useState({ name: "", login: "", role: "", cpf: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const response = await fetch("/api/equipe").catch(() => null);
    if (response?.ok) setTeam(await response.json());
    setFailed(!response?.ok);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const open = (next: Action) => {
    setForm({
      name: "",
      login: "",
      role: next.type === "role" ? next.member.role : "",
      cpf: next.type === "cpf" ? maskCpf(next.member.cpf ?? "") : "",
      password: "",
    });
    setError("");
    setAction(next);
  };

  const confirm = async () => {
    if (!action) return;
    setBusy(true);
    const failure =
      action.type === "create"
        ? await send("/api/equipe", "POST", form)
        : action.type === "role"
        ? await send("/api/equipe", "PUT", { login: action.member.login, role: form.role })
        : action.type === "cpf"
        ? await send("/api/equipe", "PUT", { login: action.member.login, cpf: form.cpf })
        : action.type === "password"
        ? await send("/api/equipe", "PUT", { login: action.member.login, password: form.password })
        : await send("/api/equipe", "DELETE", { login: action.member.login });
    if (!failure) await load();
    setBusy(false);
    setError(failure);
    if (!failure) setAction(null);
  };

  const password = (
    <Field label="Senha provisória (a pessoa troca ao entrar)">
      <input
        type="password"
        className={inputStyle}
        autoComplete="new-password"
        value={form.password}
        onChange={(e) => setForm({ ...form, password: e.target.value })}
      />
    </Field>
  );

  const role = (
    <Field label="Cargo">
      <select
        className={inputStyle}
        value={form.role}
        onChange={(e) => setForm({ ...form, role: e.target.value })}
      >
        <option value="">Selecione...</option>
        {roles.map(({ role, detail }) => (
          <option key={role} value={role}>
            {role}: {detail}
          </option>
        ))}
      </select>
    </Field>
  );

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4 md:p-6">
      <PageTitle>Equipe</PageTitle>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold text-yellow1">Equipe</h1>
        <button type="button" className={primaryButton} onClick={() => open({ type: "create" })}>
          <UserPlus size={18} /> Adicionar pessoa
        </button>
      </div>

      <Card>
        {!team && (failed ? <p role="alert">Não foi possível carregar a equipe.</p> : <Loading />)}
        <ul className={team ? "animate-appear" : "hidden"}>
          {team?.map((member) => (
            <li
              key={member.login}
              className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-line py-4 first:pt-0 last:border-0 last:pb-0 lg:flex-nowrap"
            >
              <div className="flex min-w-0 items-center gap-3">
                <Avatar name={member.name} />
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <b className="font-semibold">{member.name}</b>
                    <Badge tone={member.role === UserRoles.Admins ? "yellow" : "gray"}>{member.role}</Badge>
                    {member.mustChange && <Badge tone="blue">Senha provisória</Badge>}
                  </p>
                  <p className="mt-0.5 break-words text-sm text-gray-300">
                    Login: {member.login}
                    {member.self && " (você)"}
                  </p>
                </div>
              </div>
              <div role="group" aria-label={`Ações de ${member.name}`} className="flex w-full shrink-0 gap-2 sm:w-auto">
                {!member.self && (
                  <button type="button" className={rowButton} onClick={() => open({ type: "role", member })}>
                    <UserCog size={16} /> Cargo
                  </button>
                )}
                <button type="button" className={rowButton} onClick={() => open({ type: "cpf", member })}>
                  <IdCard size={16} /> CPF
                </button>
                <button type="button" className={rowButton} onClick={() => open({ type: "password", member })}>
                  <KeyRound size={16} /> Senha
                </button>
                {!member.self && (
                  <button
                    type="button"
                    aria-label={`Remover ${member.name}`}
                    title="Remover"
                    className={twMerge(iconButton, dangerTone)}
                    onClick={() => open({ type: "remove", member })}
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </Card>

      {action?.type === "create" && (
        <Modal
          title="Adicionar pessoa"
          confirmLabel="Adicionar"
          onConfirm={confirm}
          onClose={() => setAction(null)}
          busy={busy}
          error={error}
        >
          <div className="flex flex-col gap-4">
            <Field label="Nome">
              <input
                className={inputStyle}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </Field>
            <Field label="Login (CPF ou um nome sem espaço)">
              <input
                className={inputStyle}
                autoCapitalize="none"
                autoComplete="off"
                value={form.login}
                onChange={(e) => setForm({ ...form, login: e.target.value })}
              />
            </Field>
            {role}
            {password}
          </div>
        </Modal>
      )}
      {action?.type === "role" && (
        <Modal
          title={`Cargo de ${action.member.name}`}
          confirmLabel="Salvar"
          onConfirm={confirm}
          onClose={() => setAction(null)}
          busy={busy}
          error={error}
        >
          <div className="flex flex-col gap-4">
            {role}
            <p className="text-sm text-gray-300">Vale na hora, sem a pessoa precisar entrar de novo.</p>
          </div>
        </Modal>
      )}
      {action?.type === "cpf" && (
        <Modal
          title={`CPF de ${action.member.name}`}
          confirmLabel="Salvar"
          onConfirm={confirm}
          onClose={() => setAction(null)}
          busy={busy}
          error={error}
        >
          <div className="flex flex-col gap-4">
            <Field label="CPF">
              <input
                className={inputStyle}
                autoComplete="off"
                inputMode="numeric"
                value={form.cpf}
                onChange={(e) => setForm({ ...form, cpf: maskCpf(e.target.value) })}
              />
            </Field>
            <p className="text-sm text-gray-300">
              Serve para entrar no site e para a pessoa ver os contratos dela. Confira bem o número: ela passa a ver todos os
              contratos deste CPF, e o acesso de cliente dele deixa de valer.
            </p>
          </div>
        </Modal>
      )}
      {action?.type === "password" && (
        <Modal
          title={`Nova senha para ${action.member.name}`}
          confirmLabel="Salvar"
          onConfirm={confirm}
          onClose={() => setAction(null)}
          busy={busy}
          error={error}
        >
          {password}
        </Modal>
      )}
      {action?.type === "remove" && (
        <Modal
          title="Remover este acesso?"
          confirmLabel="Remover"
          onConfirm={confirm}
          onClose={() => setAction(null)}
          busy={busy}
          error={error}
          danger
        >
          <p>{action.member.name} deixa de entrar no painel. Nenhum contrato é alterado.</p>
        </Modal>
      )}
    </div>
  );
}
