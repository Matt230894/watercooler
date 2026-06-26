import { useCallback, useEffect, useState } from "react";
import { Droplets } from "lucide-react";
import { api } from "../api/client";
import { usePersonaSession } from "../context/persona-session";

interface BidonNivelProps {
  nivel: number;
  actualizadoPor: string | null;
  cooldownActivo: boolean;
  segundosRestantes: number;
  overridePorNivel: boolean;
  onUpdate: () => void;
}

function formatCountdown(segundos: number): string {
  const h = Math.floor(segundos / 3600);
  const m = Math.floor((segundos % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

const nivelesRapidos = [100, 75, 50, 25, 10, 0];

export function BidonNivel({
  nivel,
  actualizadoPor,
  cooldownActivo,
  segundosRestantes,
  overridePorNivel,
  onUpdate,
}: BidonNivelProps) {
  const { persona } = usePersonaSession();
  const [local, setLocal] = useState(nivel);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setLocal(nivel);
  }, [nivel]);

  const guardar = useCallback(
    async (valor: number) => {
      setLocal(valor);
      setSaving(true);
      try {
        await api.actualizarNivelBidon(valor, persona?.id);
        onUpdate();
      } catch {
        setLocal(nivel);
      } finally {
        setSaving(false);
      }
    },
    [nivel, onUpdate, persona?.id]
  );

  const critico = local <= 10;
  const vacio = local === 0;

  return (
    <section
      className={`rounded-xl border p-5 transition-colors ${
        vacio
          ? "border-red-500/60 bg-red-950/30 bidon-vacio"
          : critico
            ? "border-orange-500/50 bg-orange-950/20"
            : "border-brand-cyan/40 bg-brand-cyan/5"
      }`}
    >
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Droplets
            className={`h-5 w-5 ${vacio ? "text-red-400 bidon-shake" : "text-brand-cyan"}`}
          />
          <h3 className="font-bold">Nivel del bidón</h3>
        </div>
        <span className="font-mono text-lg font-bold text-brand-cyan">{local}%</span>
      </div>

      <div className="bidon-tank relative mx-auto mb-4 h-36 w-24 overflow-hidden rounded-b-2xl rounded-t-lg border-2 border-brand-border bg-brand-surface">
        <div
          className={`bidon-water absolute bottom-0 left-0 right-0 transition-all duration-700 ease-out ${
            vacio ? "bg-red-600/80" : critico ? "bg-orange-500/90" : "bg-brand-cyan/90"
          }`}
          style={{ height: `${local}%` }}
        />
        <div className="bidon-wave absolute bottom-0 left-0 right-0 h-3 opacity-60" style={{ bottom: `${local}%` }} />
        {local > 0 && (
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="font-mono text-2xl font-bold text-white/90 drop-shadow-lg">
              {local}
            </span>
          </div>
        )}
        {vacio && (
          <p className="absolute inset-0 flex items-center justify-center text-center text-xs font-bold uppercase text-red-200">
            Vacío
          </p>
        )}
      </div>

      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={local}
        disabled={saving}
        onChange={(e) => setLocal(Number(e.target.value))}
        onMouseUp={(e) => guardar(Number((e.target as HTMLInputElement).value))}
        onTouchEnd={(e) => guardar(Number((e.target as HTMLInputElement).value))}
        className="bidon-slider mb-3 w-full"
      />

      <div className="flex flex-wrap justify-center gap-2">
        {nivelesRapidos.map((n) => (
          <button
            key={n}
            type="button"
            disabled={saving}
            onClick={() => guardar(n)}
            className={`rounded-lg px-2 py-1 text-xs font-medium transition ${
              local === n
                ? "bg-brand-cyan text-black"
                : "border border-brand-border bg-brand-card hover:border-brand-cyan"
            }`}
          >
            {n === 0 ? "Vacío" : `${n}%`}
          </button>
        ))}
      </div>

      {actualizadoPor && (
        <p className="mt-3 text-center font-mono text-[10px] text-brand-grey">
          Último update: {actualizadoPor}
        </p>
      )}

      {cooldownActivo && !overridePorNivel && (
        <p className="mt-3 rounded-lg bg-brand-surface p-2 text-center text-xs text-brand-grey">
          Próximo cambio en <span className="text-brand-lime">{formatCountdown(segundosRestantes)}</span>
          {" · "}bajá a 0% si está vacío
        </p>
      )}
      {overridePorNivel && (
        <p className="mt-3 rounded-lg border border-brand-lime/40 bg-brand-lime/10 p-2 text-center text-xs text-brand-lime">
          Bidón vacío — se puede cambiar aunque no pasaron 24h
        </p>
      )}
    </section>
  );
}
