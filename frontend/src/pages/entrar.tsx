import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { LogIn } from "lucide-react";
import { api } from "../api/client";
import { usePersonaSession } from "../context/persona-session";

export function EntrarPage() {
  const { isLoggedIn, login } = usePersonaSession();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "/cambio";

  const [nombre, setNombre] = useState("");
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isLoggedIn) {
      navigate(from, { replace: true });
    }
  }, [isLoggedIn, navigate, from]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.loginPersonaNombre(nombre.trim(), pin);
      login(res.access_token, res.persona);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo entrar");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-6">
      <div className="text-center">
        <img src="/app-icon.svg" alt="WaterCooler" className="mx-auto h-14 object-contain" />
        <h1 className="mt-4 bg-brand-gradient bg-clip-text text-2xl font-bold text-transparent">
          Entrar a WaterCooler
        </h1>
        <p className="mt-2 text-sm text-brand-grey">
          Tu nombre y PIN. Si no tenés cuenta, creala abajo.
        </p>
      </div>

      <form onSubmit={submit} className="card-brand space-y-4 p-5">
        <div>
          <label className="mb-1 block text-sm text-brand-grey">Nombre</label>
          <input
            required
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Como te registraste"
            className="input-brand"
            autoComplete="username"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm text-brand-grey">PIN</label>
          <input
            required
            type="password"
            inputMode="numeric"
            autoComplete="current-password"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder="4 a 6 dígitos"
            className="input-brand font-mono text-center text-xl tracking-widest"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="btn-brand flex w-full items-center justify-center gap-2 rounded-lg py-3 disabled:opacity-50"
        >
          <LogIn className="h-4 w-4" />
          {loading ? "Entrando..." : "Entrar"}
        </button>
      </form>

      <p className="text-center text-sm text-brand-grey">
        ¿No tenés cuenta?{" "}
        <Link to="/registro" className="font-medium text-brand-cyan underline">
          Crear cuenta
        </Link>
      </p>

      <p className="text-center text-xs text-brand-grey">
        ¿Sos admin del sistema?{" "}
        <Link to="/admin" className="text-brand-lime underline">
          Panel admin
        </Link>
      </p>

      {error && <p className="text-center text-sm text-red-400">{error}</p>}
    </div>
  );
}
