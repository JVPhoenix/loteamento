import { useSession } from "@/context/SessionContext";
import { PageSelector } from "@/types";
import { contacts } from "@/utils/contacts";
import { Camera, FileText, Images, LayoutDashboard, LogIn, LogOut, Mail, Map, Menu, MessageCircle, Phone, User } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { PropsWithChildren, useEffect, useRef } from "react";
import { useRouter } from "next/router";
import AccountMenu, { accountItem } from "./AccountMenu";
import { Credits } from "./Credits";

const links = [
  { href: PageSelector.Lotes, label: "Lotes", icon: Map },
  { href: PageSelector.Photos, label: "Fotos", icon: Images },
  { href: PageSelector.Contact, label: "Contato", icon: Phone },
];

export default function PublicLayout({ children }: PropsWithChildren) {
  const { loading, logged, isStaff, firstName, signOut } = useSession();
  const { asPath, pathname } = useRouter();
  const menu = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    if (menu.current) menu.current.open = false;
  }, [asPath]);

  const account = isStaff
    ? [
        { href: PageSelector.Admin, label: "Dashboard", icon: LayoutDashboard },
        { href: PageSelector.AdminProfile, label: "Meu perfil", icon: User },
        { href: PageSelector.ClientArea, label: "Meus contratos", icon: FileText },
      ]
    : [{ href: PageSelector.ClientArea, label: "Meu contrato", icon: FileText }];

  const signIn = (
    <Link
      href={PageSelector.Login}
      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-yellow1 px-4 font-semibold text-black1 hover:brightness-95 active:scale-[0.98]"
    >
      <LogIn size={18} /> Entrar
    </Link>
  );

  return (
    <div className="flex min-h-screen flex-col bg-paper text-white">
      <header className="relative z-40 bg-black text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-2 md:px-6">
          <Link href={PageSelector.Home}>
            <Image src="/logoLoteamento.png" alt="Loteamento R. Martins" width={150} height={60} priority />
          </Link>
          <div className="hidden items-center gap-8 md:flex">
            <nav className="flex gap-6 font-semibold">
              {links.map(({ href, label }) => (
                <Link key={href} href={href} className="py-2 hover:text-yellow1">
                  {label}
                </Link>
              ))}
            </nav>
            {/* O espaço fica reservado, para os links não pularem */}
            <div className="flex min-h-12 min-w-24 justify-end">
              {!loading && (
                <div className="flex animate-appear items-center">{logged ? <AccountMenu links={account} /> : signIn}</div>
              )}
            </div>
          </div>
          <details ref={menu} className="md:hidden">
            <summary className="flex min-h-11 cursor-pointer items-center gap-2 list-none rounded-lg border border-white/15 bg-raised px-4 font-semibold hover:bg-raisedHover [&::-webkit-details-marker]:hidden">
              <Menu size={18} /> Menu
            </summary>
            <nav className="absolute inset-x-0 top-full flex animate-pop flex-col border-t border-line bg-black p-2">
              {links.map(({ href, label, icon: Icon }) => (
                <Link key={href} href={href} className={accountItem}>
                  <Icon size={18} /> {label}
                </Link>
              ))}
              {!loading && (
                <div className="mt-2 flex flex-col border-t border-line pt-2">
                  {logged ? (
                    <>
                      <p className="px-4 py-2 text-sm font-normal text-gray-300">Conta de {firstName}</p>
                      {account.map(({ href, label, icon: Icon }) => (
                        <Link key={href} href={href} className={accountItem}>
                          <Icon size={18} /> {label}
                        </Link>
                      ))}
                      <button type="button" className={accountItem} onClick={signOut}>
                        <LogOut size={18} /> Sair
                      </button>
                    </>
                  ) : (
                    signIn
                  )}
                </div>
              )}
            </nav>
          </details>
        </div>
      </header>

      <main className="flex flex-1 flex-col">
        <div key={pathname} className="flex flex-1 animate-page flex-col">
          {children}
        </div>
      </main>

      <footer id="contato" className="bg-black text-white">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 md:grid-cols-3 md:px-6">
          <div>
            <h2 className="mb-2 text-lg font-bold text-yellow1">Fale com a gente</h2>
            <ul className="flex flex-col">
              <li>
                <a className="inline-flex min-h-11 items-center gap-3 hover:text-yellow1" href={contacts.whatsapp} target="_blank" rel="noreferrer">
                  <MessageCircle size={18} className="text-yellow1" /> WhatsApp
                </a>
              </li>
              <li>
                <a className="inline-flex min-h-11 items-center gap-3 hover:text-yellow1" href={contacts.instagram} target="_blank" rel="noreferrer">
                  <Camera size={18} className="text-yellow1" /> Instagram
                </a>
              </li>
              <li>
                <a className="inline-flex min-h-11 items-center gap-3 hover:text-yellow1" href={contacts.email}>
                  <Mail size={18} className="text-yellow1" /> E-mail
                </a>
              </li>
            </ul>
          </div>
          <div>
            <h2 className="mb-2 text-lg font-bold text-yellow1">Escritório de vendas</h2>
            <p>Rua José Barcelos Fontenele, nº 710, Centro, Cocal - Piauí</p>
          </div>
          <div>
            <h2 className="mb-2 text-lg font-bold text-yellow1">Loteamento</h2>
            <p>Às margens da PI-309, Bairro Noventa, em frente ao Parque Aquático Vale Encantado</p>
          </div>
        </div>
        <p className="border-t border-white/20 px-4 py-4 text-center text-sm">
          <Credits />
        </p>
      </footer>
    </div>
  );
}
