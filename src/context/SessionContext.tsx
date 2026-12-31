import { UserRoles } from "@/types";
import { send } from "@/utils/request";
import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useState } from "react";

interface SessionUser {
  name: string;
  role: UserRoles;
  mustChange: boolean;
}

interface SessionContextType {
  user: SessionUser | null;
  loading: boolean;
  signIn: (login: string, password: string) => Promise<string>;
  signOut: () => Promise<void>;
  reloadSession: () => Promise<void>;
}

const SessionContext = createContext<SessionContextType | null>(null);

export function SessionProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  const reloadSession = useCallback(async () => {
    try {
      const response = await fetch("/api/sessao");
      if (!response.ok) throw new Error(`Erro ${response.status} ao verificar o acesso`);
      setUser((await response.json()).user);
    } catch (error) {
      console.error(error);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    reloadSession();
  }, [reloadSession]);

  const signIn = async (login: string, password: string) => {
    const error = await send("/api/sessao", "POST", { login, password });
    if (!error) await reloadSession();
    return error;
  };

  // Recarrega o site inteiro, para nenhum dado continuar na memória
  const signOut = async () => {
    const error = await send("/api/sessao", "DELETE", {});
    if (error) window.alert("Não foi possível sair agora. Tente de novo.");
    else window.location.assign("/");
  };

  return (
    <SessionContext.Provider value={{ user, loading, signIn, signOut, reloadSession }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession precisa do SessionProvider");
  const { user } = session;
  // Com a senha provisória, nada é liberado até a troca
  const is = (...roles: UserRoles[]) => !!user && !user.mustChange && roles.includes(user.role);

  return {
    ...session,
    logged: !!user,
    firstName: user?.name.split(" ")[0] ?? "",
    isAdmin: is(UserRoles.Admins),
    isManager: is(UserRoles.Admins, UserRoles.Employee),
    isStaff: is(UserRoles.Admins, UserRoles.Employee, UserRoles.Sales),
  };
}
