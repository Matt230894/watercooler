import { Navigate, Outlet, useLocation } from "react-router-dom";
import { usePersonaSession } from "../context/persona-session";

export function RequirePersona() {
  const { isLoggedIn } = usePersonaSession();
  const location = useLocation();

  if (!isLoggedIn) {
    return <Navigate to="/entrar" replace state={{ from: location.pathname }} />;
  }

  return <Outlet />;
}
