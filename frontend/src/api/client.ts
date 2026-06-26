const API = "/api";
export const TOKEN_KEY = "watercooler_token";
export const PERSONA_TOKEN_KEY = "watercooler_persona_token";

export interface Persona {
  id: string;
  nombre: string;
  apodo: string | null;
  avatar_url: string | null;
  activo: boolean;
  shame_disabled: boolean;
  puntos: number;
  racha_actual: number;
  racha_max: number;
  apodo_auto: string | null;
}

export interface Usuario {
  id: string;
  username: string;
  rol: "admin" | "superadmin";
  activo: boolean;
  created_at: string;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  rol: string;
  username: string;
}

export interface PersonaLoginResponse {
  access_token: string;
  token_type: string;
  rol: string;
  persona: Persona;
}

export interface Cambio {
  id: string;
  persona_id: string;
  persona_nombre: string;
  en_turno: boolean;
  foto_url: string;
  frase: string;
  puntos: number;
  created_at: string;
}

export interface Logro {
  id: string;
  persona_id: string;
  tipo: string;
  frase: string;
  created_at: string;
}

export interface Dashboard {
  banner: string;
  turno: Persona | null;
  ultimo_cambio: Cambio | null;
  shame: Array<{
    persona: Persona;
    horas: number;
    frase: string;
  }>;
  ranking_top3: Persona[];
  denuncias_recientes: Denuncia[];
  bidon_nivel: number;
  bidon_actualizado_por: string | null;
  puede_cambiar: boolean;
  cooldown_activo: boolean;
  cooldown_hasta: string | null;
  segundos_restantes: number;
  override_por_nivel: boolean;
}

export interface Denuncia {
  id: string;
  turno_persona_id: string;
  turno_nombre: string;
  turno_apodo: string | null;
  reportante: string | null;
  mensaje: string | null;
  frase: string;
  notif_enviada: boolean;
  created_at: string;
}

export interface QrInfo {
  base_url: string;
  url_acceso: string;
  url_denuncia: string;
  telegram_configurado: boolean;
  webhook_configurado: boolean;
}

export interface Perfil {
  persona: Persona;
  total_cambios: number;
  cambios_en_turno: number;
  rescates: number;
  logros: Logro[];
}

function getPersonaToken(): string | null {
  return localStorage.getItem(PERSONA_TOKEN_KEY);
}

function personaAuthHeaders(extra?: HeadersInit): HeadersInit {
  const token = getPersonaToken();
  return {
    ...(extra ?? {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

function authHeaders(extra?: HeadersInit): HeadersInit {
  const token = getToken();
  return {
    ...(extra ?? {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, init);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    if (res.status === 404) {
      throw new Error(
        typeof err.detail === "string" && err.detail
          ? err.detail
          : "No encontrado — reiniciá el backend con .\\scripts\\start-watercooler.ps1"
      );
    }
    throw new Error(
      typeof err.detail === "object" && err.detail?.mensaje
        ? err.detail.mensaje
        : typeof err.detail === "string"
          ? err.detail
          : "Error en la solicitud"
    );
  }
  return res.json() as Promise<T>;
}

async function authRequest<T>(path: string, init?: RequestInit): Promise<T> {
  return request<T>(path, {
    ...init,
    headers: authHeaders(init?.headers),
  });
}

async function personaAuthRequest<T>(path: string, init?: RequestInit): Promise<T> {
  return request<T>(path, {
    ...init,
    headers: personaAuthHeaders(init?.headers),
  });
}

export const api = {
  login: (username: string, password: string) =>
    request<LoginResponse>("/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    }),

  loginPersona: (personaId: string, pin: string) =>
    request<PersonaLoginResponse>("/personas/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ persona_id: personaId, pin }),
    }),

  loginPersonaNombre: (nombre: string, pin: string) =>
    request<PersonaLoginResponse>("/personas/login-nombre", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nombre, pin }),
    }),

  registroPersona: (data: { nombre: string; apodo?: string; pin: string }) =>
    request<PersonaLoginResponse>("/personas/registro", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }),

  me: () => authRequest<Usuario>("/auth/me"),

  listarUsuarios: () => authRequest<Usuario[]>("/auth/usuarios"),

  crearUsuario: (data: { username: string; password: string; rol: "admin" | "superadmin" }) =>
    authRequest<Usuario>("/auth/usuarios", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }),

  borrarUsuario: (id: string) =>
    authRequest<{ ok: boolean }>(`/auth/usuarios/${id}`, { method: "DELETE" }),

  dashboard: () => request<Dashboard>("/dashboard"),

  actualizarNivelBidon: (nivel: number, personaId?: string) =>
    request<{
      nivel: number;
      actualizado_por: string | null;
      puede_cambiar: boolean;
      cooldown_activo: boolean;
      segundos_restantes: number;
      override_por_nivel: boolean;
    }>("/bidon/nivel", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nivel, persona_id: personaId ?? null }),
    }),

  personas: () => request<Persona[]>("/personas"),
  ranking: () => request<Persona[]>("/ranking"),
  historial: () => request<Cambio[]>("/cambios"),
  logros: (id: string) => request<Logro[]>(`/logros/${id}`),

  miPerfil: () => personaAuthRequest<Perfil>("/perfil/me"),
  perfil: (id: string) => request<Perfil>(`/perfil/${id}`),

  actualizarMiPerfil: (data: { apodo?: string | null }) =>
    personaAuthRequest<Perfil>("/perfil/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }),

  subirMiAvatar: (foto: File) => {
    const form = new FormData();
    form.append("foto", foto);
    return personaAuthRequest<Perfil>("/perfil/me/avatar", {
      method: "POST",
      body: form,
    });
  },

  crearPersona: (data: { nombre: string; apodo?: string; pin: string }) =>
    authRequest<Persona>("/personas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...data, activo: true }),
    }),

  borrarPersona: (id: string) =>
    authRequest<{ ok: boolean; mensaje: string }>(`/personas/${id}`, { method: "DELETE" }),

  registrarCambio: (personaId: string, pin: string, foto: File) => {
    const form = new FormData();
    form.append("persona_id", personaId);
    form.append("pin", pin);
    form.append("foto", foto);
    return request<{
      cambio: Cambio;
      logros: Logro[];
      frase_ciclo: string | null;
    }>("/cambios", { method: "POST", body: form });
  },

  nuevoCiclo: () =>
    authRequest<{ numero_ciclo: number; frase: string }>("/ciclos/nuevo", { method: "POST" }),

  frases: () => authRequest<Record<string, unknown>>("/frases"),

  guardarFrases: (frases: Record<string, unknown>) =>
    authRequest<{ ok: boolean; mensaje: string }>("/frases", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ frases }),
    }),

  denunciar: (data: { reportante?: string; mensaje?: string }) =>
    request<Denuncia>("/denuncias", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }),

  qrInfo: () => request<QrInfo>("/qr-info"),

  telegramTest: () =>
    authRequest<{ ok: boolean; mensaje: string }>("/telegram/test", { method: "POST" }),

  subirAvatar: (personaId: string, foto: File) => {
    const form = new FormData();
    form.append("foto", foto);
    return authRequest<Persona>(`/personas/${personaId}/avatar`, {
      method: "POST",
      body: form,
    });
  },
};

export function mediaUrl(path: string | null): string | null {
  if (!path) return null;
  return path.startsWith("http") ? path : path;
}
