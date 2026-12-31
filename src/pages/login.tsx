import { ChangePasswordForm, SignInForm } from "@/components/account";
import { Loading } from "@/components/Loading";
import { PageTitle } from "@/components/ui";
import { useSession } from "@/context/SessionContext";
import { PageSelector } from "@/types";
import { useRouter } from "next/router";
import { useEffect } from "react";

// Entrada única: a equipe vai para o Dashboard, e o cliente para a área dele
export default function Login() {
  const { user, loading, isStaff } = useSession();
  const { replace } = useRouter();
  const ready = !!user && !user.mustChange;

  useEffect(() => {
    if (ready) replace(isStaff ? PageSelector.Admin : PageSelector.ClientArea);
  }, [ready, isStaff, replace]);

  return (
    <div className="flex flex-1 flex-col items-center justify-center p-4 py-10">
      <PageTitle>Login</PageTitle>
      <h1 className="sr-only">Login</h1>
      {loading || ready ? (
        <Loading />
      ) : (
        <div key={user ? "senha" : "entrar"} className="flex w-full animate-page justify-center">
          {user ? <ChangePasswordForm /> : <SignInForm />}
        </div>
      )}
    </div>
  );
}
