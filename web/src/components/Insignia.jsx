// Insignia de estado: siempre con texto, nunca solo color (design-system §3).
export default function Insignia({ texto, tono = 'neutro' }) {
  return <span className={`insignia insignia--${tono}`}>{texto}</span>
}
