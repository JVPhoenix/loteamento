import { ChangePasswordForm } from "@/components/account";
import { Card, ErrorText, Field, inputStyle, PageTitle, primaryButton, Row } from "@/components/ui";
import { Busy, Loading } from "@/components/Loading";
import { useLotesData } from "@/context/LotesDataContext";
import { useSession } from "@/context/SessionContext";
import { UserRoles } from "@/types";
import { digits, normalizeLogin } from "@/utils/login";
import { maskCpf } from "@/utils/sale";
import { send } from "@/utils/request";
import { FormEvent, useEffect, useState } from "react";

interface Profile {
  login: string;
  name: string;
  role: UserRoles;
  cpf: string;
}

function ProfileForm({ profile, onSaved }: { profile: Profile; onSaved: () => Promise<void> }) {
  const [name, setName] = useState(profile.name);
  const [login, setLogin] = useState(profile.login);
  const [cpf, setCpf] = useState(maskCpf(profile.cpf));
  const [current, setCurrent] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const needsPassword = normalizeLogin(login) !== profile.login || digits(cpf) !== profile.cpf;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaved(false);
    if (!name.trim()) return setError("Informe o nome");
    if (digits(cpf) && digits(cpf).length !== 11) return setError("O CPF precisa ter 11 números");
    if (needsPassword && !current) return setError("Para trocar o login ou o CPF, informe a senha atual");
    setBusy(true);
    const failure = await send("/api/perfil", "PUT", { name, login, cpf, current });
    if (!failure) await onSaved();
    setBusy(false);
    setError(failure);
    setSaved(!failure);
    if (!failure) setCurrent("");
  };

  return (
    <form onSubmit={submit} noValidate className="w-full">
      <Card title="Meus dados">
        <Field label="Nome">
          <input className={inputStyle} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Login (CPF ou um nome sem espaço)">
          <input
            className={inputStyle}
            autoCapitalize="none"
            autoComplete="username"
            value={login}
            onChange={(e) => setLogin(e.target.value)}
          />
        </Field>
        <Field label="CPF, se quiser entrar com ele também">
          <input
            className={inputStyle}
            autoComplete="off"
            inputMode="numeric"
            value={cpf}
            onChange={(e) => setCpf(maskCpf(e.target.value))}
          />
        </Field>
        {needsPassword && (
          <Field label="Senha atual, para trocar o login ou o CPF">
            <input
              type="password"
              className={inputStyle}
              autoComplete="current-password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
            />
          </Field>
        )}
        <dl>
          <Row label="Cargo">{profile.role}</Row>
        </dl>
        <p className="text-sm text-gray-300">O cargo é definido por um administrador.</p>
        <div role="alert">
          <ErrorText>{error}</ErrorText>
        </div>
        <p role="status" className="font-bold empty:hidden">
          {saved && "Dados salvos."}
        </p>
        <button type="submit" className={primaryButton} disabled={busy}>
          {busy ? <Busy>Salvando</Busy> : "Salvar dados"}
        </button>
      </Card>
    </form>
  );
}

export default function AdminProfile() {
  const { reloadSession } = useSession();
  const { reloadLotes } = useLotesData();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [failed, setFailed] = useState(false);
  const [changed, setChanged] = useState(0);

  const load = async () => {
    const response = await fetch("/api/perfil").catch(() => null);
    if (response?.ok) setProfile(await response.json());
    setFailed(!response?.ok);
  };
  useEffect(() => {
    load();
  }, []);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4 md:p-6">
      <PageTitle>Meu perfil</PageTitle>
      <h1 className="text-3xl font-bold text-yellow1">Meu perfil</h1>
      {profile ? (
        <div className="grid animate-appear items-start gap-4 lg:grid-cols-2">
          <ProfileForm
            profile={profile}
            onSaved={async () => {
              // As reservas acompanham o nome
              await Promise.all([load(), reloadSession(), reloadLotes()]);
            }}
          />
          <div className="flex flex-col gap-3">
            <ChangePasswordForm key={changed} onDone={() => setChanged(changed + 1)} />
            <p role="status" className="font-bold empty:hidden">
              {changed > 0 && "Senha trocada. Os outros aparelhos saíram da sua conta."}
            </p>
          </div>
        </div>
      ) : failed ? (
        <p role="alert">Não foi possível carregar o perfil. Atualize a página para tentar de novo.</p>
      ) : (
        <Loading />
      )}
    </div>
  );
}
