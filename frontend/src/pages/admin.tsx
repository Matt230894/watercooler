import { useEffect, useRef, useState } from "react";
import { FileText, LogOut, MessageCircle, Plus, QrCode, RefreshCw, Trash2, Upload, UserPlus } from "lucide-react";
import { api, setToken, TOKEN_KEY, type Persona, type QrInfo, type Usuario } from "../api/client";
import { Apodo, Avatar } from "../components/avatar";
import { QrCard } from "../components/qr-card";

const QR_URL_KEY = "watercooler_qr_base_url";

const inputClass = "input-brand";

export function AdminPage() {
  const [session, setSession] = useState<Usuario | null>(null);
  const [loginUser, setLoginUser] = useState("admin");
  const [loginPass, setLoginPass] = useState("");
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [nombre, setNombre] = useState("");
  const [apodo, setApodo] = useState("");
  const [pin, setPin] = useState("");
  const [newUser, setNewUser] = useState("");
  const [newUserPass, setNewUserPass] = useState("");
  const [newUserRol, setNewUserRol] = useState<"admin" | "superadmin">("admin");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const avatarRef = useRef<HTMLInputElement>(null);
  const [avatarTarget, setAvatarTarget] = useState<string | null>(null);
  const [frasesJson, setFrasesJson] = useState("");
  const [frasesOpen, setFrasesOpen] = useState(false);
  const [qrInfo, setQrInfo] = useState<QrInfo | null>(null);
  const [qrBaseOverride, setQrBaseOverride] = useState(
    () => localStorage.getItem(QR_URL_KEY) ?? ""
  );

  const load = () => api.personas().then(setPersonas);

  const loadUsuarios = () => {
    if (session?.rol === "superadmin") {
      api.listarUsuarios().then(setUsuarios).catch(() => setUsuarios([]));
    }
  };

  const restoreSession = async () => {
    if (!localStorage.getItem(TOKEN_KEY)) return;
    try {
      const me = await api.me();
      setSession(me);
    } catch {
      setToken(null);
      setSession(null);
    }
  };

  useEffect(() => {
    void restoreSession();
    load();
    api.qrInfo().then(setQrInfo).catch(() => setQrInfo(null));
  }, []);

  useEffect(() => {
    loadUsuarios();
  }, [session?.rol]);

  const qrBase = (qrBaseOverride || qrInfo?.base_url || window.location.origin).replace(
    /\/$/,
    ""
  );
  const urlAcceso = `${qrBase}/`;
  const urlDenuncia = `${qrBase}/denuncia`;

  const saveQrBase = (v: string) => {
    setQrBaseOverride(v);
    localStorage.setItem(QR_URL_KEY, v);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    try {
      const res = await api.login(loginUser, loginPass);
      setToken(res.access_token);
      const me = await api.me();
      setSession(me);
      setLoginPass("");
      setMsg(`Bienvenido, ${me.username} (${me.rol})`);
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Error de login");
    }
  };

  const logout = () => {
    setToken(null);
    setSession(null);
    setUsuarios([]);
    setMsg("Sesión cerrada.");
  };

  const crear = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    try {
      await api.crearPersona({ nombre, apodo: apodo || undefined, pin });
      setNombre("");
      setApodo("");
      setPin("");
      setMsg("Persona creada. Dale puee.");
      load();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Error");
    }
  };

  const borrarPersona = async (p: Persona) => {
    if (!confirm(`¿Borrar a ${p.nombre} de la base? Se pierde todo su historial.`)) {
      return;
    }
    setErr(null);
    try {
      const res = await api.borrarPersona(p.id);
      setMsg(res.mensaje);
      load();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Error");
    }
  };

  const probarTelegram = async () => {
    setErr(null);
    setMsg(null);
    try {
      const res = await api.telegramTest();
      setMsg(res.mensaje);
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Error");
    }
  };

  const nuevoCiclo = async () => {
    try {
      const res = await api.nuevoCiclo();
      setMsg(res.frase);
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Error");
    }
  };

  const subirAvatar = async (personaId: string, file: File) => {
    try {
      await api.subirAvatar(personaId, file);
      setMsg("Avatar actualizado.");
      load();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Error");
    }
  };

  const cargarFrases = async () => {
    setErr(null);
    try {
      const data = await api.frases();
      setFrasesJson(JSON.stringify(data, null, 2));
      setFrasesOpen(true);
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Error");
    }
  };

  const guardarFrases = async () => {
    setErr(null);
    setMsg(null);
    try {
      const parsed = JSON.parse(frasesJson) as Record<string, unknown>;
      const res = await api.guardarFrases(parsed);
      setMsg(res.mensaje);
    } catch (error) {
      setErr(error instanceof Error ? error.message : "JSON inválido");
    }
  };

  const crearUsuario = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    try {
      await api.crearUsuario({
        username: newUser,
        password: newUserPass,
        rol: newUserRol,
      });
      setNewUser("");
      setNewUserPass("");
      setMsg("Usuario admin creado.");
      loadUsuarios();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Error");
    }
  };

  const borrarUsuario = async (u: Usuario) => {
    if (!confirm(`¿Borrar al usuario ${u.username} de la base?`)) return;
    try {
      await api.borrarUsuario(u.id);
      setMsg(`Usuario ${u.username} borrado.`);
      loadUsuarios();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Error");
    }
  };

  if (!session) {
    return (
      <div className="mx-auto max-w-md space-y-6">
        <h1 className="bg-brand-gradient bg-clip-text text-2xl font-bold text-transparent">
          Admin — Login
        </h1>
        <form onSubmit={handleLogin} className="card-brand space-y-3 p-4">
          <input
            required
            value={loginUser}
            onChange={(e) => setLoginUser(e.target.value)}
            placeholder="Usuario"
            className={inputClass}
            autoComplete="username"
          />
          <input
            required
            type="password"
            value={loginPass}
            onChange={(e) => setLoginPass(e.target.value)}
            placeholder="Contraseña"
            className={inputClass}
            autoComplete="current-password"
          />
          <button type="submit" className="btn-brand w-full rounded-lg py-2">
            Entrar
          </button>
          <p className="text-xs text-brand-grey">
            Usuario inicial: <span className="font-mono">admin</span> / contraseña de{" "}
            <span className="font-mono">ADMIN_PASSWORD</span> en el .env
          </p>
        </form>
        {err && <p className="text-sm text-red-400">{err}</p>}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="bg-brand-gradient bg-clip-text text-2xl font-bold text-transparent">
          Admin
        </h1>
        <div className="flex items-center gap-2 text-sm text-brand-grey">
          <span>
            {session.username} · {session.rol}
          </span>
          <button
            type="button"
            onClick={logout}
            className="rounded-lg p-2 transition hover:bg-brand-surface hover:text-brand-cyan"
            title="Cerrar sesión"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>

      <form onSubmit={crear} className="card-brand space-y-3 p-4">
        <h2 className="flex items-center gap-2 font-semibold text-brand-cyan">
          <Plus className="h-4 w-4" /> Nueva persona
        </h2>
        <input
          required
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          placeholder="Nombre"
          className={inputClass}
        />
        <input
          value={apodo}
          onChange={(e) => setApodo(e.target.value)}
          placeholder="Apodo (opcional)"
          className={inputClass}
        />
        <input
          required
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
          placeholder="PIN 4-6 dígitos"
          className={`${inputClass} font-mono`}
        />
        <button type="submit" className="btn-brand w-full rounded-lg py-2">
          Add member
        </button>
      </form>

      <div className="card-brand space-y-4 p-4">
        <h2 className="flex items-center gap-2 font-semibold text-brand-cyan">
          <QrCode className="h-4 w-4" /> Códigos QR
        </h2>
        <p className="text-xs text-brand-grey">
          Imprimí y pegá en el dispensador. Para celular por WiFi, poné la IP de tu PC en
          APP_BASE_URL del backend y acá abajo.
        </p>
        <div>
          <label className="mb-1 block text-xs text-brand-grey">URL base para QR (opcional)</label>
          <input
            value={qrBaseOverride}
            onChange={(e) => saveQrBase(e.target.value)}
            className={inputClass}
            placeholder={qrInfo?.base_url ?? "http://192.168.x.x:5173"}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <QrCard
            title="Open WaterCooler"
            subtitle="Escaneá para ver el bidón (acceso libre)"
            url={urlAcceso}
            accent="cyan"
            downloadFilename="watercooler-access.png"
          />
          <QrCard
            title="Denunciar bidón"
            subtitle="Escaneá si no lo cambiaron"
            url={urlDenuncia}
            accent="lime"
            downloadFilename="watercooler-report.png"
          />
        </div>
        <p className="text-xs text-brand-grey">
          Notificaciones:{" "}
          {qrInfo?.telegram_configurado ? (
            <span className="text-brand-green">Telegram ✓</span>
          ) : (
            <span>Telegram ✗</span>
          )}
          {" · "}
          {qrInfo?.webhook_configurado ? (
            <span className="text-brand-green">Webhook ✓</span>
          ) : (
            <span>Webhook ✗</span>
          )}
        </p>
      </div>

      <div className="card-brand space-y-3 p-4">
        <h2 className="flex items-center gap-2 font-semibold text-brand-cyan">
          <MessageCircle className="h-4 w-4" /> Bot de Telegram
        </h2>
        <ol className="list-decimal space-y-1 pl-4 text-xs text-brand-grey">
          <li>
            Creá un bot con{" "}
            <a
              href="https://t.me/BotFather"
              target="_blank"
              rel="noreferrer"
              className="text-brand-cyan underline"
            >
              @BotFather
            </a>{" "}
            y copiá el token a <span className="font-mono">TELEGRAM_BOT_TOKEN</span>
          </li>
          <li>Agregá el bot al grupo de la oficina</li>
          <li>
            En el grupo mandá <span className="font-mono">/chatid</span> al bot y copiá el ID a{" "}
            <span className="font-mono">TELEGRAM_CHAT_ID</span>
          </li>
          <li>Reiniciá el backend</li>
        </ol>
        <p className="text-xs text-brand-grey">
          Estado:{" "}
          {qrInfo?.telegram_configurado ? (
            <span className="text-brand-green">configurado ✓</span>
          ) : (
            <span className="text-red-400">sin configurar</span>
          )}
          {" · "}
          Comandos en el grupo: <span className="font-mono">/turno /ranking /ultimo</span>
        </p>
        <button
          type="button"
          onClick={() => void probarTelegram()}
          className="btn-brand-outline w-full rounded-lg py-2 text-sm"
        >
          Enviar prueba al grupo
        </button>
        <p className="text-[10px] text-brand-grey">
          Solo admins configuran esto vía .env del servidor. Los usuarios comunes no pueden tocar la
          config.
        </p>
      </div>

      <button
        type="button"
        onClick={nuevoCiclo}
        className="btn-brand-outline flex w-full items-center justify-center gap-2 rounded-lg py-2 text-sm"
      >
        <RefreshCw className="h-4 w-4" />
        Forzar nuevo sorteo de ciclo
      </button>

      <div className="card-brand p-4">
        <button
          type="button"
          onClick={frasesOpen ? () => setFrasesOpen(false) : cargarFrases}
          className="flex w-full items-center gap-2 font-semibold text-brand-lime"
        >
          <FileText className="h-4 w-4" />
          {frasesOpen ? "Ocultar editor de frases" : "Editar frases (JSON)"}
        </button>
        {frasesOpen && (
          <div className="mt-3 space-y-2">
            <p className="text-xs text-brand-grey">
              Categories: exito, rescate, shame, shame_critical, denuncia, banner, ciclo, error_pin, badge.
            </p>
            <textarea
              value={frasesJson}
              onChange={(e) => setFrasesJson(e.target.value)}
              rows={18}
              className={`${inputClass} font-mono text-xs`}
              spellCheck={false}
            />
            <button type="button" onClick={guardarFrases} className="btn-brand w-full rounded-lg py-2">
              Guardar frases
            </button>
          </div>
        )}
      </div>

      {session.rol === "superadmin" && (
        <div className="card-brand space-y-4 p-4">
          <h2 className="flex items-center gap-2 font-semibold text-brand-lime">
            <UserPlus className="h-4 w-4" /> Usuarios admin (RBAC)
          </h2>
          <form onSubmit={crearUsuario} className="space-y-2">
            <input
              required
              value={newUser}
              onChange={(e) => setNewUser(e.target.value)}
              placeholder="Usuario nuevo"
              className={inputClass}
            />
            <input
              required
              type="password"
              value={newUserPass}
              onChange={(e) => setNewUserPass(e.target.value)}
              placeholder="Contraseña (mín. 6)"
              className={inputClass}
              minLength={6}
            />
            <select
              value={newUserRol}
              onChange={(e) => setNewUserRol(e.target.value as "admin" | "superadmin")}
              className={inputClass}
            >
              <option value="admin">admin</option>
              <option value="superadmin">superadmin</option>
            </select>
            <button type="submit" className="btn-brand w-full rounded-lg py-2 text-sm">
              Crear usuario
            </button>
          </form>
          <div className="space-y-2">
            {usuarios.map((u) => (
              <div
                key={u.id}
                className="flex items-center justify-between rounded-lg border border-brand-border px-3 py-2"
              >
                <div>
                  <span className="font-medium">{u.username}</span>
                  <span className="ml-2 text-xs text-brand-grey">{u.rol}</span>
                  {!u.activo && (
                    <span className="ml-2 text-xs text-red-400">inactivo</span>
                  )}
                </div>
                {u.activo && u.id !== session.id && (
                  <button
                    type="button"
                    onClick={() => void borrarUsuario(u)}
                    className="rounded-lg p-2 text-red-400 hover:bg-brand-surface"
                    title="Desactivar usuario"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <input
        ref={avatarRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f && avatarTarget) void subirAvatar(avatarTarget, f);
        }}
      />

      <div className="space-y-2">
        <h2 className="font-semibold">Personas ({personas.length})</h2>
        {personas.map((p) => (
          <div key={p.id} className="card-brand flex items-center gap-3 p-3">
            <Avatar persona={p} size="sm" />
            <div className="flex-1">
              <p className="font-medium">{p.nombre}</p>
              <Apodo persona={p} />
            </div>
            <button
                  type="button"
                  onClick={() => {
                    setAvatarTarget(p.id);
                    avatarRef.current?.click();
                  }}
                  className="rounded-lg p-2 text-brand-grey transition hover:bg-brand-surface hover:text-brand-cyan"
                  title="Subir avatar"
                >
                  <Upload className="h-4 w-4" />
                </button>
            <button
              type="button"
              onClick={() => void borrarPersona(p)}
              className="rounded-lg p-2 text-red-400 transition hover:bg-brand-surface"
              title="Borrar de la base"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>

      {msg && <p className="text-sm text-brand-green">{msg}</p>}
      {err && <p className="text-sm text-red-400">{err}</p>}
    </div>
  );
}
