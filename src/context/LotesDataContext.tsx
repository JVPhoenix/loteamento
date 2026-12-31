import { LotesDataInterface, Methods, StatusResponses } from "@/types";
import React, { createContext, useContext, useState, useEffect, Dispatch } from "react";

// INTERFACE FOR SUBMITS
interface LotesInfosSUBMIT {
  id: string;
  value?: number;
  label?: string;
  price?: number;
  size?: string;
  phase?: number;
  situation?: string;
  reservedBy?: string | null;
  reservedFor?: string;
  reservedForContact?: string | null;
  reservedDate?: Date;
}

// contexto criado
type LotesDataContextType = {
  lotesData: LotesDataInterface[] | null;
  handleSubmit: (infos: LotesInfosSUBMIT, methodSelection: Methods) => void;
  lotesResponseData: number;
  reloadLotes: () => void;
  setLotesResponseData: Dispatch<React.SetStateAction<number>>;
};

export const LotesDataContext = createContext<LotesDataContextType>({
  lotesData: null,
  handleSubmit: () => undefined,
  lotesResponseData: 0,
  reloadLotes: () => undefined,
  setLotesResponseData: () => null,
});

// usar o contexto criado
export const useLotesData = () => {
  return useContext(LotesDataContext);
};

// react func do context
export function LotesDataContextProvider(loteInfos: React.PropsWithChildren) {
  const [lotesData, setLotesData] = useState<LotesDataInterface[] | null>(null);
  const [lotesResponseData, setLotesResponseData] = useState<number>(0);

  const [reloads, setReloads] = useState<number>(0);
  const reloadLotes = () => setReloads((count) => count + 1);

  useEffect(() => {
    fetch("/api/lotes")
      .then((res) => {
        if (!res.ok) throw new Error(`Erro ${res.status} ao carregar lotes`);
        return res.json();
      })
      .then((data: LotesDataInterface[]) => {
        setLotesData(data);
      })
      .catch((error) => console.error(error));
  }, [lotesResponseData, reloads]);

  const handleSubmit = (loteInfos: LotesInfosSUBMIT, methodSelection: Methods) => {
    // Zera antes de enviar, para que duas respostas iguais seguidas sejam percebidas pelas telas
    setLotesResponseData(StatusResponses.Loading);
    fetch("/api/lotes", {
      method: methodSelection,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(loteInfos),
    })
      .then((response) => {
        setLotesResponseData(response.ok ? StatusResponses.Success : StatusResponses.Failure);
      })
      .catch((error) => {
        console.log(error);
        setLotesResponseData(StatusResponses.Failure);
      });
  };

  return (
    <LotesDataContext.Provider value={{ lotesData, handleSubmit, lotesResponseData, setLotesResponseData, reloadLotes }}>
      {loteInfos.children}
    </LotesDataContext.Provider>
  );
}
