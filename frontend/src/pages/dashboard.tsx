import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Droplets, Megaphone, Skull, Sparkles } from "lucide-react";
import { api, mediaUrl, type Dashboard } from "../api/client";
import { Apodo, Avatar } from "../components/avatar";
import { BidonNivel } from "../components/bidon-nivel";

const rankColors = ["text-brand-lime", "text-brand-cyan", "text-brand-green"];

function formatCountdown(segundos: number): string {
  const h = Math.floor(segundos / 3600);
  const m = Math.floor((segundos % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export function DashboardPage() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    api
      .dashboard()
      .then(setData)
      .catch((e: Error) => setError(e.message));
  };

  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, []);

  if (error) {
    return (
      <p className="rounded-lg border border-red-900 bg-red-950/50 p-4 text-red-300">
        {error} — ¿Está corriendo el backend?
      </p>
    );
  }

  if (!data) {
    return <p className="text-brand-grey">Cargando bidón...</p>;
  }

  return (
    <div className="space-y-6">
      <div className="card-brand p-4">
        <p className="font-mono text-xs uppercase tracking-wider text-brand-grey">Del día</p>
        <p className="mt-1 text-lg">{data.banner}</p>
      </div>

      <BidonNivel
        nivel={data.bidon_nivel}
        actualizadoPor={data.bidon_actualizado_por}
        cooldownActivo={data.cooldown_activo}
        segundosRestantes={data.segundos_restantes}
        overridePorNivel={data.override_por_nivel}
        onUpdate={load}
      />

      <section className="rounded-xl border border-brand-green/40 bg-brand-glow p-6 text-center">
        <p className="font-mono text-xs uppercase text-brand-cyan">Le toca a</p>
        {data.turno ? (
          <div className="mt-4 flex flex-col items-center gap-3">
            <Link to={`/perfil/${data.turno.id}`}>
              <Avatar persona={data.turno} size="lg" />
            </Link>
            <Link to={`/perfil/${data.turno.id}`} className="hover:text-brand-cyan">
              <h2 className="text-2xl font-bold">{data.turno.nombre}</h2>
            </Link>
            <Apodo persona={data.turno} />
          </div>
        ) : (
          <p className="mt-4 text-brand-grey">Add people in Admin first.</p>
        )}
        {data.puede_cambiar ? (
          <Link
            to="/cambio"
            className="btn-brand mt-6 inline-flex items-center gap-2 rounded-xl px-6 py-3"
          >
            <Droplets className="h-5 w-5" />
            Cambié el bidón
          </Link>
        ) : (
          <div className="mt-6 space-y-2">
            <p className="rounded-lg bg-brand-surface px-4 py-3 text-sm text-brand-grey">
              Cooldown activo — faltan{" "}
              <span className="font-mono text-brand-lime">
                {formatCountdown(data.segundos_restantes)}
              </span>
            </p>
            <p className="text-xs text-brand-grey">
              Marcá el bidón en 0% arriba si está vacío para habilitar el cambio.
            </p>
          </div>
        )}
      </section>

      {data.denuncias_recientes.length > 0 && (
        <section className="rounded-xl border border-brand-lime/40 bg-brand-lime/5 p-4">
          <div className="mb-3 flex items-center gap-2">
            <Megaphone className="h-5 w-5 text-brand-lime" />
            <h3 className="font-bold">Denuncias recientes</h3>
          </div>
          <div className="space-y-3">
            {data.denuncias_recientes.map((d) => (
              <div key={d.id} className="rounded-lg border border-brand-border bg-brand-card p-3">
                <p className="text-sm">
                  <span className="font-semibold text-brand-lime">{d.turno_nombre}</span>
                  {d.turno_apodo && (
                    <span className="text-brand-grey"> ({d.turno_apodo})</span>
                  )}
                </p>
                <p className="mt-1 text-sm text-brand-grey">{d.frase}</p>
                <p className="mt-1 font-mono text-[10px] text-brand-grey">
                  {new Date(d.created_at).toLocaleString("es-AR")}
                  {d.notif_enviada ? " · notif ✓" : " · solo registro"}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {data.ultimo_cambio && (
        <section className="card-brand p-4">
          <p className="font-mono text-xs text-brand-grey">Último cambio</p>
          <div className="mt-3 flex gap-4">
            {data.ultimo_cambio.foto_url && (
              <img
                src={mediaUrl(data.ultimo_cambio.foto_url) ?? ""}
                alt="Último bidón"
                className="h-24 w-24 rounded-lg border border-brand-border object-cover"
              />
            )}
            <div>
              <p className="font-semibold">{data.ultimo_cambio.persona_nombre}</p>
              <p className="mt-1 text-sm text-brand-grey">{data.ultimo_cambio.frase}</p>
              <p className="mt-2 font-mono text-xs text-brand-green">
                +{data.ultimo_cambio.puntos} pts
                {data.ultimo_cambio.en_turno ? " · en turno" : " · rescate"}
              </p>
            </div>
          </div>
        </section>
      )}

      {data.shame.length > 0 && (
        <section className="rounded-xl border border-red-900/60 bg-red-950/20 p-4">
          <div className="mb-3 flex items-center gap-2 text-red-400">
            <Skull className="h-5 w-5" />
            <h3 className="font-bold">Wall of Shame</h3>
          </div>
          {data.shame.map((s) => (
            <div key={s.persona.id} className="flex items-center gap-4">
              <Avatar persona={s.persona} shame />
              <div>
                <p className="font-semibold">{s.persona.nombre}</p>
                <p className="text-sm text-red-300/90">{s.frase}</p>
              </div>
            </div>
          ))}
        </section>
      )}

      {data.ranking_top3.length > 0 && (
        <section className="card-brand p-4">
          <div className="mb-3 flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-brand-lime" />
            <h3 className="font-bold">Wall of Fame</h3>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {data.ranking_top3.map((p, i) => (
              <div
                key={p.id}
                className="flex flex-col items-center rounded-lg border border-brand-border bg-brand-surface p-3 text-center"
              >
                <span className={`font-mono text-xs font-bold ${rankColors[i] ?? "text-brand-grey"}`}>
                  #{i + 1}
                </span>
                <Avatar persona={p} size="sm" />
                <p className="mt-2 text-sm font-medium">{p.nombre}</p>
                <p className="font-mono text-xs text-brand-cyan">{p.puntos} pts</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
