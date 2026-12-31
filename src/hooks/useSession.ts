import { UserRoles } from "@/types";
import { useUser } from "@auth0/nextjs-auth0/client";

export function useSession() {
  const { user, isLoading } = useUser();
  const roles = Array.isArray(user?.userRoles) ? (user.userRoles as string[]) : [];
  const has = (...allowed: UserRoles[]) => allowed.some((role) => roles.includes(role));

  return {
    loading: isLoading,
    logged: !!user,
    firstName: user?.name?.split(" ")[0] ?? "",
    isAdmin: has(UserRoles.Admins),
    isManager: has(UserRoles.Admins, UserRoles.Employee),
    isStaff: has(UserRoles.Admins, UserRoles.Employee, UserRoles.Sales),
  };
}
