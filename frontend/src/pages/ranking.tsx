import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, type Persona } from "../api/client";
import { Apodo, Avatar } from "../components/avatar";

const rankColors = [
  "text-brand-lime",
  "text-brand-cyan",
  "text-brand-green",
  "text-brand-grey",
];

export function RankingPage() {
  const [ranking, setRanking] = useState<Persona[]>([]);

  useEffect(() => {
    api.ranking().then(setRanking);
  }, []);

  return (
    <div className="space-y-4">
      <h1 className="bg-brand-gradient bg-clip-text text-2xl font-bold text-transparent">Ranking</h1>
      <p className="text-sm text-brand-grey">Puntos por cambios en turno y rescates. Tocá un nombre para ver el perfil.</p>

      <div className="space-y-2">
        {ranking.map((p, i) => (
          <Link
            key={p.id}
            to={`/perfil/${p.id}`}
            className="card-brand flex items-center gap-4 p-4 transition hover:border-brand-cyan"
          >
            <span className={`font-mono text-lg font-bold ${rankColors[i] ?? "text-brand-grey"}`}>
              #{i + 1}
            </span>
            <Avatar persona={p} />
            <div className="flex-1">
              <p className="font-semibold">{p.nombre}</p>
              <Apodo persona={p} />
              <p className="mt-1 font-mono text-xs text-brand-grey">
                Racha: {p.racha_actual} · Máx: {p.racha_max}
              </p>
            </div>
            <div className="text-right">
              <p className="font-mono text-2xl font-bold text-brand-cyan">{p.puntos}</p>
              <p className="text-xs text-brand-grey">pts</p>
            </div>
          </Link>
        ))}
        {ranking.length === 0 && (
          <p className="text-brand-grey">Todavía no hay ranking. Cambiá un bidón primero.</p>
        )}
      </div>
    </div>
  );
}
