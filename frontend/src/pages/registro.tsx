import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { UserPlus } from "lucide-react";
import { api } from "../api/client";
import { usePersonaSession } from "../context/persona-session";

export function RegistroPage() {
  const { login } = usePersonaSession();
  const navigate = useNavigate();

  const [nombre, setNombre] = useState("");
  const [apodo, setApodo] = useState("");
  const [pin, setPin] = useState("");
  const [pin2, setPin2] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (pin !== pin2) {
      setError("Los PIN no coinciden.");
      return;
    }
    setLoading(true);
    try {
      const res = await api.registroPersona({
        nombre: nombre.trim(),
        apodo: apodo.trim() || undefined,
        pin,
      });
      login(res.access_token, res.persona);
      navigate("/cambio", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo crear la cuenta");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-6">
      <div className="text-center">
        <h1 className="bg-brand-gradient bg-clip-text text-2xl font-bold text-transparent">
          Crear cuenta
        </h1>
        <p className="mt-2 text-sm text-brand-grey">
          Alta rápida para sumarte al bidón. El admin puede borrarte si sos un infiltrado.
        </p>
      </div>

      <form onSubmit={submit} className="card-brand space-y-4 p-5">
        <div>
          <label className="mb-1 block text-sm text-brand-grey">Nombre</label>
          <input
            required
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Tu nombre"
            className="input-brand"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm text-brand-grey">Apodo (opcional)</label>
          <input
            value={apodo}
            onChange={(e) => setApodo(e.target.value)}
            placeholder="El Croto, El Guacho..."
            className="input-brand"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm text-brand-grey">PIN (4-6 dígitos)</label>
          <input
            required
            type="password"
            inputMode="numeric"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
            className="input-brand font-mono"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm text-brand-grey">Repetí el PIN</label>
          <input
            required
            type="password"
            inputMode="numeric"
            value={pin2}
            onChange={(e) => setPin2(e.target.value.replace(/\D/g, "").slice(0, 6))}
            className="input-brand font-mono"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="btn-brand flex w-full items-center justify-center gap-2 rounded-lg py-3"
        >
          <UserPlus className="h-4 w-4" />
          {loading ? "Creando..." : "Crear cuenta y entrar"}
        </button>
      </form>

      <p className="text-center text-sm text-brand-grey">
        ¿Ya tenés cuenta?{" "}
        <Link to="/entrar" className="text-brand-cyan underline">
          Entrar
        </Link>
      </p>

      {error && <p className="text-center text-sm text-red-400">{error}</p>}
    </div>
  );
}
