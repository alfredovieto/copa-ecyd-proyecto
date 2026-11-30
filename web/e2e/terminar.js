import { limpiarDatosE2E } from './limpieza.js'

// Al terminar (pasen o fallen las pruebas): la base y el bucket quedan solo con el seed
export default async function terminar() {
  limpiarDatosE2E('final')
}
