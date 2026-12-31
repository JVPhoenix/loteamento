import { useSession } from "@/context/SessionContext";
import { ChevronDown, LogOut, LucideIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useRef } from "react";
import { twMerge } from "tailwind-merge";

export const accountItem = "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2 text-left font-semibold hover:bg-white/10";

// Tudo da conta num botão só, com o nome da pessoa
interface AccountMenuInterface {
  links: { href: string; label: string; icon: LucideIcon }[];
  className?: string; // posição da lista que se abre
}

export default function AccountMenu({ links, className }: AccountMenuInterface) {
  const { firstName, signOut } = useSession();
  const { asPath } = useRouter();
  const menu = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const close = () => menu.current?.removeAttribute("open");
    close();
    const onClick = (event: MouseEvent) => !menu.current?.contains(event.target as Node) && close();
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !menu.current?.open) return;
      close();
      menu.current.querySelector("summary")?.focus();
    };
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [asPath]);

  return (
    <details ref={menu} className="group relative">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg border border-white/15 bg-raised px-3 font-semibold hover:border-white/30 hover:bg-raisedHover [&::-webkit-details-marker]:hidden">
        <span className="sr-only">Conta de</span>
        <span className="max-w-32 truncate">{firstName}</span>
        <ChevronDown size={16} className="shrink-0 transition-transform duration-200 group-open:rotate-180" />
      </summary>
      <div
        className={twMerge(
          "absolute right-0 top-full z-50 mt-2 w-52 animate-pop rounded-xl border border-line bg-surface p-2 shadow-lg shadow-black/50",
          className,
        )}
      >
        {links.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className={accountItem}>
            <Icon size={18} /> {label}
          </Link>
        ))}
        <button type="button" className={accountItem} onClick={signOut}>
          <LogOut size={18} /> Sair
        </button>
      </div>
    </details>
  );
}
