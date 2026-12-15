interface AvatarProps {
  name: string;
  photo?: string;
  size?: number; // em pixels
}

const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || '?';

// Foto da pessoa; sem foto, mostra as iniciais
export default function Avatar({ name, photo, size = 40 }: AvatarProps) {
  const style = { width: size, height: size };
  if (photo) {
    return <img src={photo} alt={name} style={style} className="shrink-0 rounded-full object-cover ring-1 ring-petrol-line" />;
  }
  return (
    <span
      style={{ ...style, fontSize: Math.round(size * 0.38) }}
      className="flex shrink-0 items-center justify-center rounded-full bg-petrol-soft font-bold text-accent ring-1 ring-petrol-line"
      aria-label={name}
    >
      {initials(name)}
    </span>
  );
}
