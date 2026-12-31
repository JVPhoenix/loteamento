import { PageTitle, primaryButton } from "@/components/ui";
import { PageSelector } from "@/types";
import { House } from "lucide-react";
import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
      <PageTitle>Página não encontrada</PageTitle>
      <h1 className="text-3xl font-bold">Esta página não existe</h1>
      <Link className={primaryButton} href={PageSelector.Home}>
        <House size={18} /> Ir para a página inicial
      </Link>
    </div>
  );
}
