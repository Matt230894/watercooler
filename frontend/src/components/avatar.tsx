import { mediaUrl, type Persona } from "../api/client";

interface AvatarProps {
  persona: Persona;
  size?: "sm" | "md" | "lg";
  shame?: boolean;
}

const sizes = {
  sm: "h-10 w-10",
  md: "h-16 w-16",
  lg: "h-24 w-24",
};

export function Avatar({ persona, size = "md", shame = false }: AvatarProps) {
  const url = mediaUrl(persona.avatar_url);
  const initials = persona.nombre
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div
      className={`relative overflow-hidden rounded-full border-2 bg-brand-card ${sizes[size]} ${
        shame ? "shame-gray border-red-900" : "border-brand-green"
      }`}
    >
      {url ? (
        <img src={url} alt={persona.nombre} className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-brand-surface font-mono text-sm font-bold text-brand-cyan">
          {initials}
        </div>
      )}
    </div>
  );
}

export function Apodo({ persona }: { persona: Persona }) {
  const label = persona.apodo || persona.apodo_auto || persona.nombre;
  return (
    <span className="text-apodo" title={persona.nombre}>
      {label}
    </span>
  );
}
