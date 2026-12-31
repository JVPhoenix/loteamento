import Head from "next/head";
import { cloneElement, ReactElement, ReactNode, useEffect, useId, useRef } from "react";
import { twMerge } from "tailwind-merge";
import { Busy } from "./Loading";

export const money = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export const inputStyle =
  "w-full rounded-lg border border-gray-500 bg-surface p-3 text-base text-white outline-none focus:border-yellow1 focus:ring-2 focus:ring-yellow1/40 aria-[invalid=true]:border-red-400";
export const primaryButton =
  "inline-block rounded-lg bg-brand px-5 py-3 text-center font-bold text-white hover:bg-brandDark active:scale-[0.98] disabled:cursor-wait disabled:opacity-60";
export const secondaryButton =
  "inline-block rounded-lg border border-gray-500 bg-surface px-5 py-3 text-center font-bold text-white hover:border-yellow1 active:scale-[0.98] disabled:opacity-60";
export const linkButton = "font-bold text-yellow1 underline underline-offset-4 hover:text-white";
export const choiceStyle = (active: boolean) =>
  twMerge(
    "rounded-lg border border-gray-500 bg-surface px-4 py-3 font-bold hover:border-yellow1 active:scale-[0.98]",
    active && "border-brand bg-brand text-white",
  );

export const PageTitle = ({ children }: { children: string }) => (
  <Head>
    <title>{`${children} | Loteamento R. Martins`}</title>
  </Head>
);

export const ErrorText = ({ id, children }: { id?: string; children?: ReactNode }) =>
  children ? (
    <p id={id} data-erro className="animate-appear text-sm font-bold text-red-400">
      {children}
    </p>
  ) : null;

export function Field({ label, error, children }: { label: string; error?: string; children: ReactElement }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-bold">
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

export const Card = ({ title, children }: { title?: string; children: ReactNode }) => (
  <section className="flex min-w-0 flex-col gap-4 rounded-xl border border-line bg-surface p-4 md:p-6">
    {title && <h2 className="text-xl font-bold text-yellow1">{title}</h2>}
    {children}
  </section>
);

export const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex justify-between gap-4 border-b border-line py-2">
    <dt className="text-gray-300">{label}</dt>
    <dd className="min-w-0 break-words text-right font-bold">{children}</dd>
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
    <div className="flex gap-2">
      {([1, 2] as const).map((number) => (
        <button
          key={number}
          type="button"
          aria-pressed={phase === number}
          className={choiceStyle(phase === number)}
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
      <h2 id={titleId} className="mb-3 text-2xl font-bold text-yellow1">
        {title}
      </h2>
      {children}
      {error && (
        <p role="alert" className="mt-4 rounded-lg bg-red-100 p-3 font-bold text-red-800">
          {error}
        </p>
      )}
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button type="button" className={secondaryButton} disabled={busy} onClick={onClose}>
          Voltar
        </button>
        <button
          type="button"
          className={twMerge(primaryButton, danger && "bg-red-700 hover:bg-red-800")}
          disabled={busy}
          onClick={onConfirm}
        >
          {busy ? <Busy>Salvando</Busy> : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
