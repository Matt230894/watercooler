import { Droplets, History, LayoutDashboard, LogOut, Settings, Trophy, User } from "lucide-react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { usePersonaSession } from "../context/persona-session";
import { Avatar } from "../components/avatar";
import { branding } from "../config/branding";

const links = [
  { to: "/", label: "Inicio", icon: LayoutDashboard, public: true },
  { to: "/cambio", label: "Cambié el bidón", icon: Droplets, public: false },
  { to: "/ranking", label: "Ranking", icon: Trophy, public: false },
  { to: "/historial", label: "Historial", icon: History, public: false },
];

export function Navbar() {
  const { isLoggedIn, persona, logout } = usePersonaSession();
  const navigate = useNavigate();

  const salir = () => {
    logout();
    navigate("/");
  };

  return (
    <nav className="sticky top-0 z-50 border-b border-brand-border bg-brand-surface/95 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-cyan/15 text-brand-cyan">
            <Droplets className="h-5 w-5" />
          </div>
          <div className="hidden h-8 w-px bg-brand-border sm:block" />
          <div>
            <p className="bg-brand-gradient bg-clip-text font-bold leading-tight text-transparent">
              {branding.name}
            </p>
            <p className="font-mono text-[10px] text-brand-grey">{branding.tagline}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-1">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium transition sm:px-3 sm:text-sm ${
                  isActive
                    ? "nav-active"
                    : "text-brand-grey hover:bg-brand-card hover:text-brand-cyan"
                }`
              }
            >
              <Icon className="h-4 w-4" />
              <span className="hidden sm:inline">{label}</span>
            </NavLink>
          ))}
          {isLoggedIn && persona ? (
            <>
              <Link
                to="/perfil"
                className="hidden items-center gap-2 rounded-lg px-2 py-1.5 transition hover:bg-brand-card md:flex"
                title="Mi perfil"
              >
                <Avatar persona={persona} size="sm" />
                <span className="text-xs text-brand-grey">{persona.nombre}</span>
              </Link>
              <Link
                to="/perfil"
                className="rounded-lg p-2 text-brand-grey hover:bg-brand-card hover:text-brand-cyan md:hidden"
                title="Mi perfil"
              >
                <User className="h-4 w-4" />
              </Link>
              <button
                type="button"
                onClick={salir}
                className="rounded-lg p-2 text-brand-grey hover:bg-brand-card hover:text-red-400"
                title="Salir"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <NavLink
              to="/entrar"
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-brand-cyan sm:text-sm"
            >
              Entrar
            </NavLink>
          )}
          <NavLink
            to="/admin"
            className={({ isActive }) =>
              `flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium transition sm:px-3 sm:text-sm ${
                isActive
                  ? "nav-active"
                  : "text-brand-grey hover:bg-brand-card hover:text-brand-lime"
              }`
            }
          >
            <Settings className="h-4 w-4" />
            <span className="hidden sm:inline">Admin</span>
          </NavLink>
        </div>
      </div>
    </nav>
  );
}
