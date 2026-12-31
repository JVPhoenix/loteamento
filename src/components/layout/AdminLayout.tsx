import { useSession } from "@/context/SessionContext";
import { PageSelector } from "@/types";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/router";
import { PropsWithChildren } from "react";
import { twMerge } from "tailwind-merge";
import { ChangePasswordForm, SignInForm } from "../account";
import { linkButton } from "../ui";
import AccountMenu from "./AccountMenu";

const pages = [
  { href: PageSelector.Admin, label: "Início" },
  { href: PageSelector.AdminClients, label: "Clientes" },
  { href: PageSelector.AdminLotes, label: "Lotes" },
  { href: PageSelector.AdminSale, label: "Nova venda", managersOnly: true },
  { href: PageSelector.AdminContract, label: "Gerar contrato", managersOnly: true, hidden: true }, // aberta pelo cliente
  { href: PageSelector.AdminSimulations, label: "Simulações" },
  { href: PageSelector.AdminProfile, label: "Meu perfil", hidden: true }, // aberta pelo nome, no topo
  { href: PageSelector.AdminTeam, label: "Equipe", adminsOnly: true },
];

export default function AdminLayout({ children }: PropsWithChildren) {
  const { loading, user, isStaff, isManager, isAdmin } = useSession();
  const { pathname } = useRouter();
  const menu = pages.filter((page) => (!page.managersOnly || isManager) && (!page.adminsOnly || isAdmin));
  const allowed = isStaff && menu.some(({ href }) => href === pathname);

  if (loading) return <p className="min-h-screen bg-paper p-8 text-white">Carregando...</p>;

  if (!allowed) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-paper p-6 text-white">
        {user?.mustChange ? (
          <ChangePasswordForm />
        ) : user ? (
          <h1 className="text-2xl font-bold">Você não tem permissão para ver esta página</h1>
        ) : (
          <SignInForm />
        )}
        <Link className={linkButton} href={PageSelector.Home}>
          Ir para o site
        </Link>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-paper text-white lg:flex-row">
      <aside className="flex flex-col bg-black text-white lg:sticky lg:top-0 lg:h-screen lg:w-56 lg:shrink-0 lg:py-4">
        <div className="flex items-center justify-between px-4 py-2 lg:flex-col lg:items-start lg:gap-2">
          <Link href={PageSelector.Admin} title="Início do painel">
            <Image src="/logoLoteamento.png" alt="Loteamento R. Martins" width={130} height={52} priority />
          </Link>
          <AccountMenu
            className="lg:left-0 lg:right-auto"
            links={[
              { href: PageSelector.AdminProfile, label: "Meu perfil" },
              { href: PageSelector.Home, label: "Ver o site" },
            ]}
          />
        </div>
        <nav className="flex overflow-x-auto px-2 lg:mt-4 lg:flex-col lg:gap-1">
          {menu.filter((page) => !page.hidden).map(({ href, label }) => (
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
