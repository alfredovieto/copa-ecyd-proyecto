// Matriz de permisos del panel (PROYECTO.md §2): solo Registro y Administración técnica revisan.
export const REVISORES = ['registro', 'admin_tecnico']
export const puedeRevisar = (usuario) => REVISORES.includes(usuario?.rol)
export const ESTADOS_REVISABLES = ['enviada', 'en_revision']

// Texto del botón para cada destino de la máquina de estados (PROYECTO.md §5.2).
export const ACCIONES_ESTADO = {
  en_revision: { boton: 'Iniciar revisión', confirmar: 'La inscripción pasará a "En revisión".', tono: 'primario' },
  aprobada: { boton: 'Aprobar inscripción', confirmar: 'El equipo quedará inscrito en la copa.', tono: 'primario' },
  cambios_solicitados: {
    boton: 'Solicitar cambios',
    confirmar: 'El responsable podrá corregir y volver a enviar. Explícale qué debe cambiar.',
    tono: 'secundario',
  },
  rechazada: { boton: 'Rechazar inscripción', confirmar: 'La inscripción quedará rechazada.', tono: 'peligro' },
  cancelada: { boton: 'Cancelar inscripción', confirmar: 'La inscripción quedará cancelada.', tono: 'peligro' },
}
