import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Award, Camera, Droplets, Save, Sparkles } from "lucide-react";
import { api, type Perfil } from "../api/client";
import { Apodo, Avatar } from "../components/avatar";
import { usePersonaSession } from "../context/persona-session";

function PerfilContent({
  data,
  editable,
  onAvatar,
  onSaveApodo,
}: {
  data: Perfil;
  editable: boolean;
  onAvatar?: (f: File) => void;
  onSaveApodo?: (apodo: string) => void;
}) {
  const { persona } = data;
  const [apodo, setApodo] = useState(persona.apodo ?? "");
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setApodo(persona.apodo ?? "");
  }, [persona.apodo]);

  const guardarApodo = async () => {
    if (!onSaveApodo) return;
    setSaving(true);
    try {
      await onSaveApodo(apodo.trim());
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div className="card-brand flex flex-col items-center p-6 text-center">
        <div className="relative">
          <Avatar persona={persona} size="lg" />
          {editable && onAvatar && (
            <>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onAvatar(f);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="absolute bottom-0 right-0 rounded-full border-2 border-brand-surface bg-brand-cyan p-2 text-black shadow-lg transition hover:bg-brand-lime"
                title="Cambiar foto"
              >
                <Camera className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
        <h1 className="mt-4 text-2xl font-bold">{persona.nombre}</h1>
        <Apodo persona={persona} />

        {editable && onSaveApodo ? (
          <div className="mt-4 w-full max-w-xs space-y-2">
            <label className="block text-left text-xs text-brand-grey">Tu apodo</label>
            <div className="flex gap-2">
              <input
                value={apodo}
                onChange={(e) => setApodo(e.target.value)}
                placeholder="El Croto, El Guacho..."
                className="input-brand flex-1 text-sm"
              />
              <button
                type="button"
                onClick={() => void guardarApodo()}
                disabled={saving}
                className="btn-brand rounded-lg px-3 py-2"
                title="Guardar apodo"
              >
                <Save className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : (
          persona.apodo && (
            <p className="mt-2 text-sm text-brand-grey">Apodo: {persona.apodo}</p>
          )
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="card-brand p-4 text-center">
          <p className="font-mono text-2xl font-bold text-brand-cyan">{persona.puntos}</p>
          <p className="text-xs text-brand-grey">Puntos</p>
        </div>
        <div className="card-brand p-4 text-center">
          <p className="font-mono text-2xl font-bold text-brand-lime">{persona.racha_actual}</p>
          <p className="text-xs text-brand-grey">Racha</p>
        </div>
        <div className="card-brand p-4 text-center">
          <p className="font-mono text-2xl font-bold text-brand-green">{data.total_cambios}</p>
          <p className="text-xs text-brand-grey">Cambios</p>
        </div>
        <div className="card-brand p-4 text-center">
          <p className="font-mono text-2xl font-bold text-orange-400">{data.rescates}</p>
          <p className="text-xs text-brand-grey">Rescates</p>
        </div>
      </div>

      <div className="card-brand p-4">
        <div className="mb-3 flex items-center gap-2">
          <Droplets className="h-4 w-4 text-brand-cyan" />
          <p className="text-sm text-brand-grey">
            {data.cambios_en_turno} en turno · racha máx {persona.racha_max}
          </p>
        </div>
      </div>

      {data.logros.length > 0 && (
        <section className="card-brand p-4">
          <div className="mb-3 flex items-center gap-2">
            <Award className="h-5 w-5 text-brand-lime" />
            <h2 className="font-bold">Logros</h2>
          </div>
          <div className="space-y-2">
            {data.logros.map((l) => (
              <div
                key={l.id}
                className="rounded-lg border border-brand-border bg-brand-surface p-3"
              >
                <p className="font-mono text-xs text-brand-lime">{l.tipo}</p>
                <p className="text-sm">{l.frase}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {data.logros.length === 0 && (
        <p className="text-center text-sm text-brand-grey">
          <Sparkles className="mb-1 inline h-4 w-4" /> Todavía sin badges. Cambiá un bidón.
        </p>
      )}
    </div>
  );
}

export function PerfilPage() {
  const { id } = useParams<{ id?: string }>();
  const { persona: sessionPersona, isLoggedIn, updatePersona } = usePersonaSession();
  const [data, setData] = useState<Perfil | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const esMio = !id || (sessionPersona && id === sessionPersona.id);
  const editable = Boolean(esMio && isLoggedIn);

  useEffect(() => {
    setError(null);
    if (esMio && isLoggedIn) {
      api
        .miPerfil()
        .then(setData)
        .catch((e: Error) => setError(e.message));
    } else if (id) {
      api
        .perfil(id)
        .then(setData)
        .catch((e: Error) => setError(e.message));
    } else {
      setData(null);
    }
  }, [id, esMio, isLoggedIn]);

  const subirAvatar = async (foto: File) => {
    setUploading(true);
    setError(null);
    try {
      const res = await api.subirMiAvatar(foto);
      setData(res);
      updatePersona(res.persona);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo subir la foto");
    } finally {
      setUploading(false);
    }
  };

  const guardarApodo = async (apodo: string) => {
    const res = await api.actualizarMiPerfil({ apodo: apodo || null });
    setData(res);
    updatePersona(res.persona);
  };

  if (!id && !isLoggedIn) {
    return (
      <p className="text-center text-brand-grey">
        Tenés que{" "}
        <Link to="/entrar" className="text-brand-cyan underline">
          entrar
        </Link>{" "}
        para ver tu perfil.
      </p>
    );
  }

  if (error) {
    return <p className="text-center text-red-400">{error}</p>;
  }

  if (!data) {
    return <p className="text-center text-brand-grey">Cargando perfil...</p>;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="bg-brand-gradient bg-clip-text text-2xl font-bold text-transparent">
          {editable ? "Mi perfil" : `Perfil de ${data.persona.nombre}`}
        </h1>
        {!editable && id && (
          <Link to="/ranking" className="text-sm text-brand-cyan underline">
            Volver al ranking
          </Link>
        )}
      </div>
      {uploading && (
        <p className="text-center text-sm text-brand-cyan">Subiendo foto...</p>
      )}
      <PerfilContent
        data={data}
        editable={editable}
        onAvatar={editable ? subirAvatar : undefined}
        onSaveApodo={editable ? guardarApodo : undefined}
      />
    </div>
  );
}
