import ClientPageContent from "@/components/client/ClientPageContent";
import ClientPageSearch from "@/components/client/ClientPageSearch";
import { ClientsDataInterface, PageSelector } from "@/types";
import { useState } from "react";
import { twMerge } from "tailwind-merge";

export default function ClientPage_Temporary() {
  const [contracts, setContracts] = useState<ClientsDataInterface[]>([]);
  const [selectedOption, setSelectedOption] = useState<string>("");
  const [searchError, setSearchError] = useState<string | null>(null);

  const searchClient = contracts.filter((client) => !selectedOption || client.contractNumber === selectedOption);

  const handleSearch = async (cpf: string, birth: string) => {
    setSearchError(null);
    try {
      const response = await fetch("/api/client-search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cpf, birth }),
      });
      if (!response.ok) throw new Error(`Erro ${response.status} na consulta`);

      const found: ClientsDataInterface[] = await response.json();
      setContracts(found);
      if (found.length === 0) setSearchError("CPF ou data de nascimento inválidos");
    } catch (error) {
      console.error(error);
      setSearchError("Não foi possível consultar agora, tente novamente");
    }
  };

  const handleResetOptions = () => {
    setContracts([]);
    setSelectedOption("");
    setSearchError(null);
  };

  return (
    <div className="w-auto m-auto">
      {searchClient?.length && searchClient?.length === 1 ? (
        <ClientPageContent
          data={searchClient[0]}
          page={PageSelector.ClientSearch}
          handleResetOptions={handleResetOptions}
        />
      ) : (
        searchClient?.length === 0 && (
          <ClientPageSearch searchError={searchError} handleSearch={handleSearch} />
        )
      )}

      {searchClient?.length && searchClient?.length >= 2 ? (
        <>
          <h1 className="text-white text-center drop-shadow-titles text-xl response:text-2xl font-bold select-none mb-2">
            SELECIONE UM CONTRATO
          </h1>
          {searchClient
            ?.filter((option) => option.status)
            .map((clientContracts) => {
              return (
                <div
                  className={twMerge(
                    "ease-in-out duration-200 m-auto w-auto p-4 select-none active:duration-100 cursor-not-allowed",
                    "border border-solid rounded-tr-lg rounded-bl-lg rounded-tl-2xl rounded-br-2xl m-2 text-center",
                    "hover:text-yellow1 hover:scale-110 active:scale-90 hover:border-yellow1 border-white text-white cursor-pointer"
                  )}
                  key={clientContracts.lote}
                  onClick={() => setSelectedOption(clientContracts.contractNumber)}
                >
                  <h1>Contrato Nº {clientContracts.contractNumber}</h1>
                  <h1>{clientContracts.lote}</h1>
                </div>
              );
            })}
        </>
      ) : null}
    </div>
  );
}
