import { useClientsData } from "@/context/ClientsDataContext";
import { useExpensesData } from "@/context/ExpensesDataContext";
import { useLotesData } from "@/context/LotesDataContext";
import { useSession } from "@/context/SessionContext";
import { PageSelector } from "@/types";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/router";
import { PropsWithChildren, useEffect } from "react";
import { twMerge } from "tailwind-merge";
import { SplashScreen } from "../Loading";
import { linkButton } from "../ui";
import AccountMenu from "./AccountMenu";
import { Credits } from "./Credits";

const pages = [
  { href: PageSelector.Home, label: "Início" }, // página inicial do site
  { href: PageSelector.Admin, label: "Dashboard" },
  { href: PageSelector.AdminClients, label: "Clientes" },
  { href: PageSelector.AdminLotes, label: "Lotes" },
  { href: PageSelector.AdminSale, label: "Nova venda", managersOnly: true },
  { href: PageSelector.AdminContract, label: "Gerar contrato", managersOnly: true, hidden: true }, // aberta pelo cliente
  { href: PageSelector.AdminExpenses, label: "Custos", managersOnly: true },
  { href: PageSelector.AdminSimulations, label: "Simulações" },
  { href: PageSelector.AdminProfile, label: "Meu perfil", hidden: true }, // aberta pelo nome, no topo
  { href: PageSelector.AdminTeam, label: "Equipe", adminsOnly: true },
];

export default function AdminLayout({ children }: PropsWithChildren) {
  const { loading, user, isStaff, isManager, isAdmin } = useSession();
  const clients = useClientsData();
  const lotes = useLotesData();
  const costs = useExpensesData();
  const { pathname, replace } = useRouter();
  const ready = !!user && !user.mustChange;
  const menu = pages.filter((page) => (!page.managersOnly || isManager) && (!page.adminsOnly || isAdmin));
  const allowed = isStaff && menu.some(({ href }) => href === pathname);

  useEffect(() => {
    if (!loading && !ready) replace(PageSelector.Login);
  }, [loading, ready, replace]);

  if (!ready) return <SplashScreen />;

  if (!allowed) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-paper p-6 text-white">
        <h1 className="text-2xl font-bold">Você não tem permissão para ver esta página</h1>
        <Link className={linkButton} href={PageSelector.Home}>
          Ir para o site
        </Link>
      </div>
    );
  }

  // O menu e o conteúdo aparecem juntos, quando os dados chegam. Depois as telas trocam sem espera.
  const waiting =
    (!clients.clientsData && !clients.failed) ||
    (!lotes.lotesData && !lotes.failed) ||
    (isManager && !costs.expenses && !costs.failed);
  if (waiting) return <SplashScreen />;

  return (
    <div className="flex min-h-screen animate-appear flex-col bg-paper text-white lg:flex-row">
      <aside className="flex flex-col bg-black text-white lg:sticky lg:top-0 lg:h-screen lg:w-56 lg:shrink-0 lg:py-4">
        <div className="flex items-center justify-between px-4 py-2 lg:flex-col lg:items-start lg:gap-2">
          <Link href={PageSelector.Home} title="Ir para o site">
            <Image src="/logoLoteamento.png" alt="Loteamento R. Martins" width={130} height={52} priority />
          </Link>
          <AccountMenu
            className="lg:left-0 lg:right-auto"
            links={[
              { href: PageSelector.AdminProfile, label: "Meu perfil" },
              { href: PageSelector.ClientArea, label: "Meus contratos" },
            ]}
          />
        </div>
        <nav className="flex overflow-x-auto px-2 lg:mt-4 lg:min-h-0 lg:flex-1 lg:flex-col lg:gap-1 lg:overflow-y-auto">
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
        <p className="hidden px-4 pt-4 text-xs leading-relaxed text-gray-300 lg:block">
          <Credits />
        </p>
      </aside>
      <main className="flex min-w-0 flex-1 flex-col">
        <div key={pathname} className="flex flex-1 animate-page flex-col">
          {children}
        </div>
        <p className="px-4 py-6 text-center text-xs leading-relaxed text-gray-300 lg:hidden">
          <Credits />
        </p>
      </main>
    </div>
  );
}
