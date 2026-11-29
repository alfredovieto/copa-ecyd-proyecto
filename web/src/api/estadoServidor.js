import { useSyncExternalStore } from 'react'

/**
 * Estado global "el servidor está despertando".
 * El plan gratuito de Render duerme la API tras ~15 min sin uso y la primera petición
 * tarda hasta un minuto: mientras haya alguna petición lenta, la interfaz lo avisa.
 */
let peticionesLentas = 0
const suscriptores = new Set()

const notificar = () => suscriptores.forEach((fn) => fn())

export function marcarPeticionLenta() {
  peticionesLentas += 1
  if (peticionesLentas === 1) notificar()
}

export function terminarPeticionLenta() {
  peticionesLentas = Math.max(0, peticionesLentas - 1)
  if (peticionesLentas === 0) notificar()
}

export function servidorDespertando() {
  return peticionesLentas > 0
}

export function suscribirse(fn) {
  suscriptores.add(fn)
  return () => suscriptores.delete(fn)
}

/** Para pruebas: vuelve al estado inicial. */
export function reiniciarEstadoServidor() {
  peticionesLentas = 0
  notificar()
}

export function useServidorDespertando() {
  return useSyncExternalStore(suscribirse, servidorDespertando, servidorDespertando)
}
