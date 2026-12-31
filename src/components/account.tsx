import { useSession } from "@/context/SessionContext";
import { UserRoles } from "@/types";
import { MIN_PASSWORD, passwordError } from "@/utils/login";
import { send } from "@/utils/request";
import { FormEvent, useState } from "react";
import { Busy } from "./Loading";
import { Card, ErrorText, Field, inputStyle, primaryButton } from "./ui";

export function SignInForm() {
  const { signIn } = useSession();
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!login.trim() || !password) return setError("Preencha o login e a senha");
    setBusy(true);
    setError(await signIn(login, password));
    setBusy(false);
  };

  return (
    <form onSubmit={submit} noValidate className="w-full max-w-md">
      <Card title="Entrar">
        <Field label="CPF ou usuário">
          <input
            className={inputStyle}
            autoComplete="username"
            autoCapitalize="none"
            value={login}
            onChange={(e) => setLogin(e.target.value)}
          />
        </Field>
        <Field label="Senha">
          <input
            type="password"
            className={inputStyle}
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <div role="alert">
          <ErrorText>{error}</ErrorText>
        </div>
        <button type="submit" className={primaryButton} disabled={busy}>
          {busy ? <Busy>Entrando</Busy> : "Entrar"}
        </button>
        <p className="text-sm text-gray-300">
          Cliente no primeiro acesso: entre com o CPF, e a senha é a sua data de nascimento, só com números (exemplo:
          05081990).
        </p>
      </Card>
    </form>
  );
}

export function ChangePasswordForm({ onDone }: { onDone?: () => void }) {
  const { user, reloadSession } = useSession();
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [repeated, setRepeated] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const invalid = passwordError(password, "");
    if (invalid) return setError(invalid);
    if (password !== repeated) return setError("As duas senhas estão diferentes");
    setBusy(true);
    const failure = await send("/api/senha", "PUT", { current, password });
    setBusy(false);
    setError(failure);
    if (failure) return;
    await reloadSession();
    onDone?.();
  };

  const field = (label: string, value: string, onChange: (value: string) => void, autoComplete: string) => (
    <Field label={label}>
      <input
        type="password"
        className={inputStyle}
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  );

  return (
    <form onSubmit={submit} noValidate className="w-full max-w-md">
      <Card title={user?.mustChange ? "Crie a sua senha" : "Trocar a senha"}>
        {user?.mustChange && (
          <div role="status" className="rounded-lg bg-yellow1 p-4 text-black1">
            <p className="font-bold">Você precisa trocar a senha para continuar</p>
            <p>
              {user.role === UserRoles.Users
                ? "A data de nascimento só vale no primeiro acesso, porque outras pessoas podem saber qual é. Depois da troca, entre sempre com o CPF e a senha nova."
                : "A senha que você recebeu é provisória. Depois da troca, entre sempre com a senha nova."}
            </p>
          </div>
        )}
        <p>
          Use pelo menos {MIN_PASSWORD} caracteres, com alguma letra.
        </p>
        {!user?.mustChange && field("Senha atual", current, setCurrent, "current-password")}
        {field("Nova senha", password, setPassword, "new-password")}
        {field("Repita a nova senha", repeated, setRepeated, "new-password")}
        <div role="alert">
          <ErrorText>{error}</ErrorText>
        </div>
        <button type="submit" className={primaryButton} disabled={busy}>
          {busy ? <Busy>Salvando</Busy> : "Salvar senha"}
        </button>
      </Card>
    </form>
  );
}
