import Image from "next/image";
import { ReactNode } from "react";
import { twMerge } from "tailwind-merge";

export const Spinner = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={twMerge("spinner h-5 w-5 shrink-0", className)}>
    <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="3" opacity="0.25" />
    <path d="M12 3a9 9 0 0 1 9 9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
  </svg>
);

// Dentro de uma tela que já apareceu. Só surge se demorar, para não piscar.
export const Loading = ({ children = "Carregando" }: { children?: string }) => (
  <div role="status" className="flex flex-1 animate-late flex-col items-center justify-center gap-3 py-16">
    <Spinner className="h-10 w-10 text-yellow1" />
    <span className="text-sm text-gray-300">{children}</span>
  </div>
);

// Tela inteira, enquanto o painel busca tudo o que precisa
export const SplashScreen = () => (
  <div role="status" className="flex min-h-screen flex-col items-center justify-center gap-6 bg-paper text-white">
    <Image src="/logoLoteamento.png" alt="Loteamento R. Martins" width={200} height={80} priority />
    <Spinner className="h-10 w-10 text-yellow1" />
    <span className="sr-only">Carregando</span>
  </div>
);

// Texto de botão que está trabalhando
export const Busy = ({ children }: { children: ReactNode }) => (
  <span className="inline-flex items-center justify-center gap-2">
    <Spinner />
    {children}
  </span>
);
