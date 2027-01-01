import Head from "next/head";
import { cloneElement, ReactElement, ReactNode, useEffect, useId, useRef } from "react";
import { twMerge } from "tailwind-merge";
import { ChevronDown, CircleAlert, X } from "lucide-react";
import { Busy } from "./Loading";

export const money = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export const inputStyle =
  "min-h-11 w-full rounded-lg border border-gray-500 bg-field px-3 py-2.5 text-base text-white outline-none hover:border-gray-400 focus:border-yellow1 focus:ring-2 focus:ring-yellow1/40 aria-[invalid=true]:border-red-400 disabled:opacity-60 [&:is(select)]:appearance-none [&:is(select)]:pr-10 [&[type=search]]:pl-10";

const button =
  "inline-flex items-center justify-center gap-2 rounded-lg border text-center font-semibold text-white active:scale-[0.98] disabled:opacity-60 [&>svg]:shrink-0";
const neutral = "border-white/15 bg-raised hover:border-white/30 hover:bg-raisedHover";
const large = "min-h-11 px-4 py-2.5";

// A ação principal da tela
export const primaryButton = `${button} ${large} border-white/10 bg-brand hover:bg-brandHover disabled:cursor-wait`;
export const secondaryButton = `${button} ${large} ${neutral}`;
// Dentro de listas e ao lado de títulos
export const smallButton = `${button} min-h-9 px-3 py-1.5 text-sm touch:min-h-11 ${neutral}`;
// Só o ícone: precisa de aria-label e title
export const iconButton = `${button} h-9 w-9 shrink-0 touch:h-11 touch:w-11 ${neutral}`;
// Somado a um dos botões de cima, no que apaga ou encerra
export const dangerTone = "text-red-300 hover:border-red-400/60 hover:bg-red-500/20 hover:text-red-200";
export const choiceStyle = (active: boolean) =>
  twMerge(button, large, neutral, active && "border-yellow1 bg-yellow1 text-black1 hover:border-yellow1 hover:bg-yellow1");

const tones = {
  red: "bg-red-500/15 text-red-300 ring-red-400/30",
  green: "bg-green-500/15 text-green-300 ring-green-400/30",
  blue: "bg-blue-500/15 text-blue-300 ring-blue-400/30",
  yellow: "bg-yellow1/15 text-yellow1 ring-yellow1/30",
  gray: "bg-white/10 text-gray-200 ring-white/20",
};
export type Tone = keyof typeof tones;
export const Badge = ({ tone, children }: { tone: Tone; children: ReactNode }) => (
  <span
    className={twMerge(
      "inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-sm font-semibold ring-1 ring-inset",
      tones[tone],
    )}
  >
    {children}
  </span>
);

export const Avatar = ({ name }: { name: string }) => {
  const words = name.trim().split(/\s+/);
  const initials = [words[0], words.length > 1 ? words[words.length - 1] : ""].map((word) => word.charAt(0)).join("");
  return (
    <span
      aria-hidden="true"
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-yellow1/15 text-sm font-semibold uppercase text-yellow1"
    >
      {initials}
    </span>
  );
};

export const PageTitle = ({ children }: { children: string }) => (
  <Head>
    <title>{`${children} | Loteamento R. Martins`}</title>
  </Head>
);

export const ErrorText = ({ id, children }: { id?: string; children?: ReactNode }) =>
  children ? (
    <p id={id} data-erro className="animate-appear text-sm font-semibold text-red-400">
      {children}
    </p>
  ) : null;

export const ErrorBox = ({ children }: { children: ReactNode }) => (
  <p
    role="alert"
    className="flex items-start gap-2 rounded-lg border border-red-400/40 bg-red-500/15 p-3 font-semibold text-red-200"
  >
    <CircleAlert size={20} className="mt-0.5 shrink-0" />
    <span className="min-w-0">{children}</span>
  </p>
);

// Parte da tela que fica recolhida até alguém abrir
export const Disclosure = ({ label, open, children }: { label: string; open?: boolean; children: ReactNode }) => (
  <details className="group" open={open || undefined}>
    <summary className={twMerge(smallButton, "cursor-pointer list-none [&::-webkit-details-marker]:hidden")}>
      {label}
      <ChevronDown size={16} className="transition-transform duration-200 group-open:rotate-180" />
    </summary>
    <div className="pt-4">{children}</div>
  </details>
);

export function Field({ label, error, children }: { label: string; error?: string; children: ReactElement }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-gray-200">
        {label}
      </label>
      {cloneElement(children, { id, "aria-invalid": !!error, "aria-describedby": error && `${id}-erro` })}
      <ErrorText id={`${id}-erro`}>{error}</ErrorText>
    </div>
  );
}

export const Check = (props: { label: string; checked: boolean; onChange: (checked: boolean) => void }) => (
  <label className="flex items-center gap-2">
    <input
      type="checkbox"
      className="h-5 w-5 accent-brand"
      checked={props.checked}
      onChange={(e) => props.onChange(e.target.checked)}
    />
    {props.label}
  </label>
);

export const Card = ({ title, action, children }: { title?: string; action?: ReactNode; children: ReactNode }) => (
  <section className="flex min-w-0 flex-col gap-4 rounded-xl border border-line bg-surface p-4 md:p-6">
    {title && (
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 className="text-lg font-semibold">{title}</h2>
        {action}
      </div>
    )}
    {children}
  </section>
);

export const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex justify-between gap-4 border-b border-line py-2">
    <dt className="text-gray-300">{label}</dt>
    <dd className="min-w-0 break-words text-right font-semibold">{children}</dd>
  </div>
);

// Digita-se só os números, e os dois últimos são os centavos
export function MoneyInput({ value, onChange, ...props }: { value: number; onChange: (value: number) => void }) {
  return (
    <input
      {...props}
      inputMode="numeric"
      className={inputStyle}
      value={value ? money(value) : ""}
      placeholder="R$ 0,00"
      onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, "").slice(0, 10)) / 100)}
    />
  );
}

export function PhaseTabs({ phase, onChange }: { phase: 1 | 2; onChange: (phase: 1 | 2) => void }) {
  return (
    <div className="flex w-fit gap-1 rounded-xl bg-field p-1">
      {([1, 2] as const).map((number) => (
        <button
          key={number}
          type="button"
          aria-pressed={phase === number}
          className={twMerge(
            "min-h-9 rounded-lg px-4 font-semibold text-gray-300 hover:text-white touch:min-h-11",
            phase === number && "bg-yellow1 text-black1 hover:text-black1",
          )}
          onClick={() => phase !== number && onChange(number)}
        >
          {number}ª etapa
        </button>
      ))}
    </div>
  );
}

interface ModalProps {
  title: string;
  onClose: () => void;
  confirmLabel: string;
  onConfirm: () => void;
  busy: boolean;
  error?: string;
  danger?: boolean;
  children: ReactNode;
}

// Aberta enquanto está na tela: mostre com {aberto && <Modal ... />}
export function Modal({ title, onClose, confirmLabel, onConfirm, busy, error, danger, children }: ModalProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      className="animate-dialog w-[min(36rem,calc(100vw-2rem))] rounded-xl border border-line bg-surface p-6 text-white backdrop:bg-black/60"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      <div className="mb-4 flex items-start justify-between gap-4">
        <h2 id={titleId} className="text-xl font-semibold">
          {title}
        </h2>
        <button
          type="button"
          aria-label="Fechar"
          title="Fechar"
          className={twMerge(iconButton, "-mr-2 -mt-1 border-transparent bg-transparent")}
          disabled={busy}
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>
      {children}
      {error && (
        <div className="mt-4">
          <ErrorBox>{error}</ErrorBox>
        </div>
      )}
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button type="button" className={secondaryButton} disabled={busy} onClick={onClose}>
          Voltar
        </button>
        <button
          type="button"
          className={twMerge(primaryButton, danger && "bg-red-700 hover:bg-red-600")}
          disabled={busy}
          onClick={onConfirm}
        >
          {busy ? <Busy>Salvando</Busy> : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
