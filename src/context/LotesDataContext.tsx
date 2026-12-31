import { LotesDataInterface } from "@/types";
import { send } from "@/utils/request";
import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useState } from "react";

type LoteChange = { id: string } & Partial<
  Record<"situation" | "reservedBy" | "reservedFor" | "reservedForContact" | "reservedDate", string | null>
>;

interface LotesDataContextType {
  lotesData: LotesDataInterface[] | null;
  failed: boolean;
  reloadLotes: () => Promise<void>;
  saveLote: (change: LoteChange) => Promise<string>;
}

const LotesDataContext = createContext<LotesDataContextType>({
  lotesData: null,
  failed: false,
  reloadLotes: async () => undefined,
  saveLote: async () => "",
});

export const useLotesData = () => useContext(LotesDataContext);

export function LotesDataContextProvider({ children }: PropsWithChildren) {
  const [lotesData, setLotesData] = useState<LotesDataInterface[] | null>(null);
  const [failed, setFailed] = useState(false);

  const reloadLotes = useCallback(async () => {
    try {
      const response = await fetch("/api/lotes");
      if (!response.ok) throw new Error(`Erro ${response.status} ao carregar lotes`);
      setLotesData(await response.json());
      setFailed(false);
    } catch (error) {
      console.error(error);
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    reloadLotes();
  }, [reloadLotes]);

  const saveLote = async (change: LoteChange) => {
    const error = await send("/api/lotes", "PUT", change);
    await reloadLotes();
    return error;
  };

  return (
    <LotesDataContext.Provider value={{ lotesData, failed, reloadLotes, saveLote }}>{children}</LotesDataContext.Provider>
  );
}
