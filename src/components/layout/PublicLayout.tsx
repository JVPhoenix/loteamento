import { useSession } from "@/context/SessionContext";
import { PageSelector } from "@/types";
import { contacts } from "@/utils/contacts";
import Image from "next/image";
import Link from "next/link";
import { PropsWithChildren, useEffect, useRef } from "react";
import { useRouter } from "next/router";
import AccountMenu, { accountItem } from "./AccountMenu";
import packageInfo from "../../../package.json";

const links = [
  { href: PageSelector.Lotes, label: "Lotes" },
  { href: PageSelector.Photos, label: "Fotos" },
  { href: PageSelector.Contact, label: "Contato" },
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
        { href: PageSelector.Admin, label: "Dashboard" },
        { href: PageSelector.AdminProfile, label: "Meu perfil" },
      ]
    : [{ href: PageSelector.ClientArea, label: "Meu contrato" }];

  const signIn = (
    <Link
      href={PageSelector.Login}
      className="rounded-lg bg-yellow1 px-5 py-3 text-center font-bold text-black1 hover:brightness-95"
    >
      Entrar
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
            <nav className="flex gap-6 font-bold">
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
            <summary className="cursor-pointer list-none rounded-lg border border-white/50 px-4 py-2 font-bold">
              Menu
            </summary>
            <nav className="absolute inset-x-0 top-full flex animate-pop flex-col border-t border-line bg-black p-2 font-bold">
              {links.map(({ href, label }) => (
                <Link key={href} href={href} className={accountItem}>
                  {label}
                </Link>
              ))}
              {!loading && (
                <div className="mt-2 flex flex-col border-t border-line pt-2">
                  {logged ? (
                    <>
                      <p className="px-4 py-2 text-sm font-normal text-gray-300">Conta de {firstName}</p>
                      {account.map(({ href, label }) => (
                        <Link key={href} href={href} className={accountItem}>
                          {label}
                        </Link>
                      ))}
                      <button type="button" className={accountItem} onClick={signOut}>
                        Sair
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
                <a className="inline-block py-2 underline underline-offset-4" href={contacts.whatsapp} target="_blank" rel="noreferrer">
                  WhatsApp
                </a>
              </li>
              <li>
                <a className="inline-block py-2 underline underline-offset-4" href={contacts.instagram} target="_blank" rel="noreferrer">
                  Instagram
                </a>
              </li>
              <li>
                <a className="inline-block py-2 underline underline-offset-4" href={contacts.email}>
                  E-mail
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
          © 2022-{new Date().getFullYear()} Loteamento R. Martins · Versão {packageInfo.version}, por{" "}
          <a
            className="underline underline-offset-4"
            href="https://jvphoenixportfolio.netlify.app/"
            target="_blank"
            rel="noreferrer"
          >
            João Vitor Oliveira
          </a>
        </p>
      </footer>
    </div>
  );
}
