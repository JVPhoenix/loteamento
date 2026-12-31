import { useClientsData } from "@/context/ClientsDataContext";
import { useExpensesData } from "@/context/ExpensesDataContext";
import { useLotesData } from "@/context/LotesDataContext";
import { useSession } from "@/context/SessionContext";
import { PageSelector } from "@/types";
import { Calculator, CirclePlus, FileText, House, LayoutDashboard, Map, Receipt, ShieldCheck, User, Users } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/router";
import { PropsWithChildren, useEffect } from "react";
import { twMerge } from "tailwind-merge";
import { SplashScreen } from "../Loading";
import { secondaryButton } from "../ui";
import AccountMenu from "./AccountMenu";
import { Credits } from "./Credits";

const pages = [
  { href: PageSelector.Home, label: "Início", icon: House }, // página inicial do site
  { href: PageSelector.Admin, label: "Dashboard", icon: LayoutDashboard },
  { href: PageSelector.AdminClients, label: "Clientes", icon: Users },
  { href: PageSelector.AdminLotes, label: "Lotes", icon: Map },
  { href: PageSelector.AdminSale, label: "Nova venda", icon: CirclePlus, managersOnly: true },
  { href: PageSelector.AdminContract, label: "Gerar contrato", icon: FileText, managersOnly: true, hidden: true }, // aberta pelo cliente
  { href: PageSelector.AdminExpenses, label: "Custos", icon: Receipt, managersOnly: true },
  { href: PageSelector.AdminSimulations, label: "Simulações", icon: Calculator },
  { href: PageSelector.AdminProfile, label: "Meu perfil", icon: User, hidden: true }, // aberta pelo nome, no topo
  { href: PageSelector.AdminTeam, label: "Equipe", icon: ShieldCheck, adminsOnly: true },
];

// No celular o menu rola de lado: a tela aberta fica à vista
const showInMenu = (link: HTMLAnchorElement | null) => {
  const nav = link?.parentElement;
  if (nav) nav.scrollLeft = link.offsetLeft - (nav.clientWidth - link.offsetWidth) / 2;
};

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
        <Link className={secondaryButton} href={PageSelector.Home}>
          <House size={18} /> Ir para o site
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
              { href: PageSelector.AdminProfile, label: "Meu perfil", icon: User },
              { href: PageSelector.ClientArea, label: "Meus contratos", icon: FileText },
            ]}
          />
        </div>
        <nav className="flex gap-1 overflow-x-auto px-2 pb-2 lg:mt-4 lg:pb-0 lg:min-h-0 lg:flex-1 lg:flex-col lg:gap-1 lg:overflow-y-auto">
          {menu.filter((page) => !page.hidden).map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                ref={pathname === href ? showInMenu : undefined}
                aria-current={pathname === href ? "page" : undefined}
                className={twMerge(
                  "flex min-h-11 shrink-0 items-center gap-2.5 rounded-lg px-3 font-semibold text-gray-300 hover:bg-white/10 hover:text-white",
                  pathname === href && "bg-yellow1/15 text-yellow1 hover:bg-yellow1/15 hover:text-yellow1",
                )}
              >
                <Icon size={18} className="shrink-0" /> {label}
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
