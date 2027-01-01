import { useSession } from "@/context/SessionContext";
import { ClientsDataInterface, ContractDetails } from "@/types";
import type { ContractRules } from "@/utils/contract";
import type { PersonChange } from "@/utils/person";
import { send } from "@/utils/request";
import { usePathname } from "next/navigation";
import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useState } from "react";
import { useLotesData } from "./LotesDataContext";

type ClientChange = Pick<ClientsDataInterface, "id"> &
  Partial<Pick<ClientsDataInterface, "status" | "paymentList">> & {
    obs?: string | null;
    rules?: ContractRules | null;
    details?: ContractDetails;
    receipts?: number; // quantos recebimentos a tela via, obrigatório para mudar regras ou parcelas
  };

interface ClientsDataContextType {
  clientsData: ClientsDataInterface[] | null;
  failed: boolean;
  reloadClients: () => Promise<void>;
  saveClient: (change: ClientChange) => Promise<string>;
  savePerson: (body: { id: string; change: PersonChange; everyContract: boolean }) => Promise<string>;
  sendPayment: (method: "POST" | "PUT" | "DELETE", body: unknown) => Promise<string>;
}

const ClientsDataContext = createContext<ClientsDataContextType>({
  clientsData: null,
  failed: false,
  reloadClients: async () => undefined,
  saveClient: async () => "",
  savePerson: async () => "",
  sendPayment: async () => "",
});

export const useClientsData = () => useContext(ClientsDataContext);

// Só a área administrativa carrega clientes. Quem pode ver é decidido no servidor.
export function ClientsDataContextProvider({ children }: PropsWithChildren) {
  const [clientsData, setClientsData] = useState<ClientsDataInterface[] | null>(null);
  const [failed, setFailed] = useState(false);
  const { reloadLotes } = useLotesData();
  const { isStaff, loading } = useSession();
  const pathname = usePathname();
  // Busca junto com a verificação do acesso, sem esperar por ela. Sem acesso, o servidor recusa.
  const canLoad = (isStaff || loading) && !!pathname?.startsWith("/admin");

  const reloadClients = useCallback(async () => {
    try {
      const response = await fetch("/api/clients");
      if (response.status === 401 || response.status === 403) return;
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
      setFailed(false);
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

  // O nome e o telefone também aparecem no mapa de lotes
  const savePerson: ClientsDataContextType["savePerson"] = async (body) => {
    const error = await send("/api/cadastro", "PUT", body);
    await Promise.all([reloadClients(), reloadLotes()]);
    return error;
  };

  // Registra, corrige ou apaga um recebimento
  const sendPayment = async (method: "POST" | "PUT" | "DELETE", body: unknown) => {
    const error = await send("/api/pagamentos", method, body);
    await reloadClients();
    return error;
  };

  return (
    <ClientsDataContext.Provider value={{ clientsData, failed, reloadClients, saveClient, savePerson, sendPayment }}>
      {children}
    </ClientsDataContext.Provider>
  );
}
