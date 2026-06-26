import { useEffect, useState } from "react";
import { api, mediaUrl, type Cambio } from "../api/client";

export function HistorialPage() {
  const [cambios, setCambios] = useState<Cambio[]>([]);

  useEffect(() => {
    api.historial().then(setCambios);
  }, []);

  return (
    <div className="space-y-4">
      <h1 className="bg-brand-gradient bg-clip-text text-2xl font-bold text-transparent">Historial</h1>
      <p className="text-sm text-brand-grey">Feed de bidones con prueba fotográfica.</p>

      <div className="space-y-4">
        {cambios.map((c) => (
          <article key={c.id} className="card-brand overflow-hidden">
            <img
              src={mediaUrl(c.foto_url) ?? ""}
              alt={`Bidón por ${c.persona_nombre}`}
              className="h-48 w-full object-cover"
            />
            <div className="p-4">
              <div className="flex items-center justify-between">
                <p className="font-semibold">{c.persona_nombre}</p>
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-xs ${
                    c.en_turno
                      ? "bg-brand-green/20 text-brand-green"
                      : "bg-brand-lime/20 text-brand-lime"
                  }`}
                >
                  {c.en_turno ? "en turno" : "rescate"}
                </span>
              </div>
              <p className="mt-2 text-sm text-brand-grey">{c.frase}</p>
              <p className="mt-2 font-mono text-xs text-brand-cyan">
                {new Date(c.created_at).toLocaleString("es-AR")} · +{c.puntos} pts
              </p>
            </div>
          </article>
        ))}
        {cambios.length === 0 && (
          <p className="text-brand-grey">Sin cambios todavía. El bidón espera.</p>
        )}
      </div>
    </div>
  );
}
