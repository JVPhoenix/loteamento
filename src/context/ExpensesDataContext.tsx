import { useSession } from "@/context/SessionContext";
import type { SavedExpense } from "@/utils/expense";
import { send } from "@/utils/request";
import { usePathname } from "next/navigation";
import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useState } from "react";

interface ExpensesDataContextType {
  expenses: SavedExpense[] | null;
  failed: boolean;
  saveExpense: (method: "POST" | "PUT" | "DELETE", body: unknown) => Promise<string>;
}

const ExpensesDataContext = createContext<ExpensesDataContextType>({
  expenses: null,
  failed: false,
  saveExpense: async () => "",
});

export const useExpensesData = () => useContext(ExpensesDataContext);

// Só para administrador e funcionário. Quem pode ver é decidido no servidor.
export function ExpensesDataContextProvider({ children }: PropsWithChildren) {
  const [expenses, setExpenses] = useState<SavedExpense[] | null>(null);
  const [failed, setFailed] = useState(false);
  const { isManager, loading } = useSession();
  const pathname = usePathname();
  const canLoad = (isManager || loading) && !!pathname?.startsWith("/admin");

  const reload = useCallback(async () => {
    try {
      const response = await fetch("/api/custos");
      if (response.status === 401 || response.status === 403) return;
      if (!response.ok) throw new Error(`Erro ${response.status} ao carregar os custos`);
      setExpenses(await response.json());
      setFailed(false);
    } catch (error) {
      console.error(error);
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    if (canLoad) {
      reload();
      return;
    }
    setExpenses(null);
    setFailed(false);
  }, [canLoad, reload]);

  const saveExpense = async (method: "POST" | "PUT" | "DELETE", body: unknown) => {
    const error = await send("/api/custos", method, body);
    await reload();
    return error;
  };

  return (
    <ExpensesDataContext.Provider value={{ expenses, failed, saveExpense }}>{children}</ExpensesDataContext.Provider>
  );
}
