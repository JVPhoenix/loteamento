import { useSession } from "@/hooks/useSession";
import { PageSelector } from "@/types";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/router";
import { PropsWithChildren } from "react";
import { twMerge } from "tailwind-merge";
import { primaryButton, secondaryButton } from "../ui";

const pages = [
  { href: PageSelector.Admin, label: "Início" },
  { href: PageSelector.AdminClients, label: "Clientes" },
  { href: PageSelector.AdminLotes, label: "Lotes" },
  { href: PageSelector.AdminSale, label: "Nova venda", managersOnly: true },
  { href: PageSelector.AdminSimulations, label: "Simulações" },
];

export default function AdminLayout({ children }: PropsWithChildren) {
  const { loading, logged, isStaff, isManager, firstName } = useSession();
  const { pathname } = useRouter();
  const allowed = isStaff && (isManager || !pages.find(({ href }) => href === pathname)?.managersOnly);

  if (loading) return <p className="min-h-screen bg-paper p-8 text-white">Carregando...</p>;

  if (!allowed) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-paper p-6 text-center text-white">
        <h1 className="text-2xl font-bold">
          {logged ? "Você não tem permissão para ver esta página" : "Entre com a sua conta para acessar o painel"}
        </h1>
        <div className="flex flex-wrap justify-center gap-3">
          <Link className={secondaryButton} href={PageSelector.Home}>
            Ir para o site
          </Link>
          {!logged && (
            <a className={primaryButton} href={PageSelector.Login}>
              Entrar
            </a>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-paper text-white lg:flex-row">
      <aside className="flex flex-col bg-black text-white lg:sticky lg:top-0 lg:h-screen lg:w-56 lg:shrink-0 lg:py-4">
        <div className="flex items-center justify-between px-4 py-2 lg:flex-col lg:items-start lg:gap-2">
          <Link href={PageSelector.Home} title="Ir para o site">
            <Image src="/logoLoteamento.png" alt="Loteamento R. Martins" width={130} height={52} priority />
          </Link>
          <p className="text-sm lg:order-last">
            {firstName} ·{" "}
            <a className="underline underline-offset-4" href={PageSelector.Logout}>
              Sair
            </a>
          </p>
        </div>
        <nav className="flex overflow-x-auto px-2 lg:mt-4 lg:flex-col lg:gap-1">
          {pages
            .filter(({ managersOnly }) => !managersOnly || isManager)
            .map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                aria-current={pathname === href ? "page" : undefined}
                className={twMerge(
                  "shrink-0 rounded-t-lg px-4 py-3 font-bold hover:text-yellow1 lg:rounded-lg",
                  pathname === href && "bg-yellow1 text-black1 hover:text-black1",
                )}
              >
                {label}
              </Link>
            ))}
        </nav>
      </aside>
      <main className="flex min-w-0 flex-1 flex-col">{children}</main>
    </div>
  );
}
