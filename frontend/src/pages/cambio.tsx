import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Camera, CheckCircle2, Clock } from "lucide-react";
import { api, type Dashboard, type Logro } from "../api/client";
import { usePersonaSession } from "../context/persona-session";
import { Apodo, Avatar } from "../components/avatar";

function formatCountdown(segundos: number): string {
  const h = Math.floor(segundos / 3600);
  const m = Math.floor((segundos % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export function CambioPage() {
  const { persona: sessionPersona } = usePersonaSession();
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [pin, setPin] = useState("");
  const [foto, setFoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{
    frase: string;
    logros: Logro[];
    fraseCiclo: string | null;
  } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api.dashboard().then(setDashboard).catch(() => setDashboard(null));
  }, [success]);

  const onFile = (file: File | null) => {
    setFoto(file);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(file ? URL.createObjectURL(file) : null);
  };

  const puedeCambiar = dashboard?.puede_cambiar ?? true;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionPersona || !pin || !foto) {
      setError("Session, PIN, and cooler photo are required.");
      return;
    }
    if (!puedeCambiar) {
      setError("Todavía no se puede cambiar. Bajá el nivel a 0% en el dashboard si está vacío.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.registrarCambio(sessionPersona.id, pin, foto);
      setSuccess({
        frase: res.cambio.frase,
        logros: res.logros,
        fraseCiclo: res.frase_ciclo,
      });
      setPin("");
      onFile(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setLoading(false);
    }
  };

  if (!sessionPersona) {
    return (
      <p className="text-brand-grey">
        Tenés que{" "}
        <Link to="/entrar" className="text-brand-cyan underline">
          entrar
        </Link>{" "}
        primero.
      </p>
    );
  }

  if (success) {
    return (
      <div className="confetti space-y-4 rounded-xl border border-brand-green/50 bg-brand-glow p-6 text-center">
        <CheckCircle2 className="mx-auto h-16 w-16 text-brand-green" />
        <p className="text-xl font-bold">¡Bidón registrado!</p>
        <p className="text-lg text-white/90">{success.frase}</p>
        {success.logros.map((l) => (
          <div key={l.id} className="rounded-lg border border-brand-border bg-brand-card p-3">
            <p className="font-mono text-xs text-brand-lime">BADGE: {l.tipo}</p>
            <p className="text-sm">{l.frase}</p>
          </div>
        ))}
        {success.fraseCiclo && (
          <p className="font-mono text-sm text-brand-cyan">{success.fraseCiclo}</p>
        )}
        <Link to="/" className="btn-brand inline-block rounded-lg px-4 py-2">
          Volver al dashboard
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-md space-y-6">
      <h1 className="bg-brand-gradient bg-clip-text text-2xl font-bold text-transparent">
        Cambié el bidón
      </h1>
      <p className="text-sm text-brand-grey">PIN + foto obligatoria. Sin excusas.</p>

      <div className="card-brand flex items-center gap-4 p-4">
        <Avatar persona={sessionPersona} size="lg" />
        <div>
          <p className="font-medium">{sessionPersona.nombre}</p>
          <Apodo persona={sessionPersona} />
        </div>
      </div>

      {dashboard && !puedeCambiar && (
        <div className="flex items-start gap-3 rounded-lg border border-orange-500/40 bg-orange-950/30 p-4 text-sm">
          <Clock className="mt-0.5 h-5 w-5 shrink-0 text-orange-400" />
          <div>
            <p className="font-medium text-orange-200">Cooldown de 24h activo</p>
            <p className="mt-1 text-brand-grey">
              Faltan{" "}
              <span className="font-mono text-brand-lime">
                {formatCountdown(dashboard.segundos_restantes)}
              </span>
              . Si el bidón está vacío, marcá 0% en el{" "}
              <Link to="/" className="text-brand-cyan underline">
                dashboard
              </Link>
              .
            </p>
          </div>
        </div>
      )}

      {dashboard?.override_por_nivel && (
        <p className="rounded-lg border border-brand-lime/40 bg-brand-lime/10 p-3 text-center text-sm text-brand-lime">
          Bidón en 0% — cambio autorizado antes de las 24h
        </p>
      )}

      <div>
        <label className="mb-2 block text-sm text-brand-grey">PIN (4-6 dígitos)</label>
        <input
          type="password"
          inputMode="numeric"
          maxLength={6}
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
          className="input-brand px-4 py-3 font-mono text-center text-2xl tracking-widest text-brand-cyan focus:border-brand-lime"
          placeholder="••••"
        />
      </div>

      <div>
        <label className="mb-2 block text-sm text-brand-grey">Foto del bidón nuevo</label>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => onFile(e.target.files?.[0] ?? null)}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed border-brand-border bg-brand-surface py-8 transition hover:border-brand-cyan"
        >
          {preview ? (
            <img src={preview} alt="Preview" className="h-40 rounded-lg object-cover" />
          ) : (
            <>
              <Camera className="h-10 w-10 text-brand-grey" />
              <span className="text-sm text-brand-grey">Take a photo of the new bottle</span>
            </>
          )}
        </button>
      </div>

      {error && (
        <p className="rounded-lg bg-red-950/50 p-3 text-sm text-red-300">{error}</p>
      )}

      <button
        type="submit"
        disabled={loading || !puedeCambiar}
        className="btn-brand w-full rounded-xl py-4 text-lg font-bold disabled:opacity-50"
      >
        {loading ? "Registrando..." : "Confirmar cambio"}
      </button>
    </form>
  );
}
