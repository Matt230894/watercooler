import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { PERSONA_TOKEN_KEY, type Persona } from "../api/client";

const PERSONA_KEY = "watercooler_persona";

interface PersonaSessionContextValue {
  persona: Persona | null;
  token: string | null;
  isLoggedIn: boolean;
  login: (token: string, persona: Persona) => void;
  logout: () => void;
  updatePersona: (persona: Persona) => void;
}

const PersonaSessionContext = createContext<PersonaSessionContextValue | null>(null);

function readStoredPersona(): Persona | null {
  const raw = localStorage.getItem(PERSONA_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Persona;
  } catch {
    return null;
  }
}

export function PersonaSessionProvider({ children }: { children: ReactNode }) {
  const [persona, setPersona] = useState<Persona | null>(() => readStoredPersona());
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(PERSONA_TOKEN_KEY));

  const login = useCallback((newToken: string, newPersona: Persona) => {
    localStorage.setItem(PERSONA_TOKEN_KEY, newToken);
    localStorage.setItem(PERSONA_KEY, JSON.stringify(newPersona));
    setToken(newToken);
    setPersona(newPersona);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(PERSONA_TOKEN_KEY);
    localStorage.removeItem(PERSONA_KEY);
    setToken(null);
    setPersona(null);
  }, []);

  const updatePersona = useCallback((updated: Persona) => {
    localStorage.setItem(PERSONA_KEY, JSON.stringify(updated));
    setPersona(updated);
  }, []);

  const value = useMemo(
    () => ({
      persona,
      token,
      isLoggedIn: Boolean(token && persona),
      login,
      logout,
      updatePersona,
    }),
    [persona, token, login, logout, updatePersona]
  );

  return <PersonaSessionContext.Provider value={value}>{children}</PersonaSessionContext.Provider>;
}

export function usePersonaSession() {
  const ctx = useContext(PersonaSessionContext);
  if (!ctx) throw new Error("usePersonaSession fuera de PersonaSessionProvider");
  return ctx;
}
