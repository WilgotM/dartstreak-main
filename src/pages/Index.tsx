import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { returnPath } from "@/lib/returnPath";

export default function Index({ children }: { children: ReactNode }) {
  const { user, isPasswordRecovery } = useAuth();
  if (isPasswordRecovery) return <Navigate replace to="/auth" />;
  const target = user && returnPath();
  if (target && target !== "/") return <Navigate replace to={target} />;
  return children;
}
