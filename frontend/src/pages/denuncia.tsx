import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Megaphone } from "lucide-react";
import { Link } from "react-router-dom";
import { api, type Dashboard, type Denuncia } from "../api/client";
import { Apodo, Avatar } from "../components/avatar";

export function DenunciaPage() {
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [reportante, setReportante] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Denuncia | null>(null);

  useEffect(() => {
    api.dashboard().then(setDashboard).catch(() => setDashboard(null));
  }, []);

  const enviar = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.denunciar({
        reportante: reportante.trim() || undefined,
        mensaje: mensaje.trim() || undefined,
      });
      setResult(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error al denunciar");
    } finally {
      setLoading(false);
    }
  };

  if (result) {
    return (
      <div className="mx-auto max-w-md space-y-4 text-center">
        <CheckCircle2 className="mx-auto h-16 w-16 text-brand-green" />
        <h1 className="text-2xl font-bold">Denuncia enviada</h1>
        <p className="text-brand-grey">{result.frase}</p>
        {result.notif_enviada ? (
          <p className="text-sm text-brand-cyan">Notificación enviada al grupo.</p>
        ) : (
          <p className="text-sm text-brand-grey">
            Quedó registrada. Configurá Telegram/webhook en el servidor para push.
          </p>
        )}
        <Link to="/" className="btn-brand inline-block rounded-lg px-4 py-2">
          Volver al inicio
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md space-y-6">
      <div className="flex items-center gap-3">
        <Megaphone className="h-8 w-8 text-brand-lime" />
        <div>
          <h1 className="text-2xl font-bold">Denunciar bidón</h1>
          <p className="text-sm text-brand-grey">Escaneaste el QR de denuncia. Sin piedad.</p>
        </div>
      </div>

      {dashboard?.turno ? (
        <section className="card-brand border-brand-lime/40 p-4 text-center">
          <p className="font-mono text-xs uppercase text-brand-lime">Le toca a</p>
          <div className="mt-3 flex flex-col items-center gap-2">
            <Avatar persona={dashboard.turno} size="lg" />
            <p className="text-xl font-bold">{dashboard.turno.nombre}</p>
            <Apodo persona={dashboard.turno} />
          </div>
        </section>
      ) : (
        <p className="text-brand-grey">No hay turno cargado todavía.</p>
      )}

      <div className="space-y-3">
        <div>
          <label className="mb-1 block text-sm text-brand-grey">Tu nombre (opcional)</label>
          <input
            value={reportante}
            onChange={(e) => setReportante(e.target.value)}
            className="input-brand"
            placeholder="Anónimo también vale"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm text-brand-grey">Comentario (opcional)</label>
          <textarea
            value={mensaje}
            onChange={(e) => setMensaje(e.target.value)}
            rows={3}
            className="input-brand"
            placeholder="El bidón está vacío hace rato..."
          />
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-900 bg-red-950/30 p-3 text-sm text-red-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      <button
        type="button"
        onClick={enviar}
        disabled={loading || !dashboard?.turno}
        className="w-full rounded-xl bg-brand-lime py-4 text-lg font-bold text-black transition hover:opacity-90 disabled:opacity-50"
      >
        {loading ? "Enviando..." : "Denunciar que no cambió el bidón"}
      </button>

      <Link to="/cambio" className="block text-center text-sm text-brand-cyan">
        ¿Lo cambiaste vos? Registrá el cambio acá
      </Link>
    </div>
  );
}
