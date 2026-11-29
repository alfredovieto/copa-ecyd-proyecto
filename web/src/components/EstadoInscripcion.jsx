// Estado administrativo de la inscripción: siempre con texto, nunca solo color (design-system §3).
export const ESTADOS = {
  borrador: { texto: 'Borrador', tono: 'neutro' },
  enviada: { texto: 'Enviada', tono: 'info' },
  en_revision: { texto: 'En revisión', tono: 'info' },
  cambios_solicitados: { texto: 'Cambios solicitados', tono: 'advertencia' },
  aprobada: { texto: 'Aprobada', tono: 'exito' },
  rechazada: { texto: 'Rechazada', tono: 'peligro' },
  cancelada: { texto: 'Cancelada', tono: 'neutro' },
}

export default function EstadoInscripcion({ estado }) {
  const { texto, tono } = ESTADOS[estado] ?? { texto: estado, tono: 'neutro' }
  return <span className={`insignia insignia--${tono}`}>{texto}</span>
}
