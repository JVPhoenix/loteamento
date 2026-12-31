import { useSession } from "@/hooks/useSession";
import { ClientsDataInterface } from "@/types";
import { send } from "@/utils/request";
import { usePathname } from "next/navigation";
import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useState } from "react";
import { useLotesData } from "./LotesDataContext";

type ClientChange = { id: string } & { [Key in keyof ClientsDataInterface]?: ClientsDataInterface[Key] | null };

interface ClientsDataContextType {
  clientsData: ClientsDataInterface[] | null;
  failed: boolean;
  reloadClients: () => Promise<void>;
  saveClient: (change: ClientChange) => Promise<string>;
}

const ClientsDataContext = createContext<ClientsDataContextType>({
  clientsData: null,
  failed: false,
  reloadClients: async () => undefined,
  saveClient: async () => "",
});

export const useClientsData = () => useContext(ClientsDataContext);

// Só a área administrativa carrega clientes. Quem pode ver é decidido no servidor.
export function ClientsDataContextProvider({ children }: PropsWithChildren) {
  const [clientsData, setClientsData] = useState<ClientsDataInterface[] | null>(null);
  const [failed, setFailed] = useState(false);
  const { reloadLotes } = useLotesData();
  const { isStaff } = useSession();
  const pathname = usePathname();
  const canLoad = isStaff && !!pathname?.startsWith("/admin");

  const reloadClients = useCallback(async () => {
    try {
      const response = await fetch("/api/clients");
      if (!response.ok) throw new Error(`Erro ${response.status} ao carregar clientes`);
      setClientsData(await response.json());
      setFailed(false);
    } catch (error) {
      console.error(error);
      setFailed(true);
    }
  }, []);

  // Atualiza ao entrar no painel e ao voltar para a aba, sem ficar consultando o servidor o tempo todo
  useEffect(() => {
    if (!canLoad) {
      setClientsData(null);
      return;
    }
    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      reloadClients();
      reloadLotes();
    };
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [canLoad, reloadClients, reloadLotes]);

  const saveClient = async (change: ClientChange) => {
    const error = await send("/api/clients", "PUT", change);
    // Encerrar ou reativar um contrato também muda a situação do lote
    await Promise.all([reloadClients(), change.status !== undefined && reloadLotes()]);
    return error;
  };

  return (
    <ClientsDataContext.Provider value={{ clientsData, failed, reloadClients, saveClient }}>
      {children}
    </ClientsDataContext.Provider>
  );
}
