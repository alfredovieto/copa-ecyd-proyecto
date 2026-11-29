import { useAhora } from '../hooks/useAhora'
import { calcularRestante } from '../utils/formato'

const dos = (n) => String(n).padStart(2, '0')

// Cuenta regresiva hasta `destino`. Los números cambian cada segundo, así que se ocultan
// a lectores de pantalla (que los anunciarían sin parar); `etiqueta` da el dato completo.
export default function CuentaRegresiva({ destino, etiqueta }) {
  const ahora = useAhora()
  const { dias, horas, minutos, segundos } = calcularRestante(destino, ahora)

  return (
    <div className="cuenta">
      <p className="sr-only">{etiqueta}</p>
      <div className="cuenta__celdas" aria-hidden="true">
        {[
          [dias, 'Días'],
          [horas, 'Horas'],
          [minutos, 'Min'],
          [segundos, 'Seg'],
        ].map(([valor, texto]) => (
          <div className="cuenta__celda" key={texto}>
            <span className="cuenta__numero">{dos(valor)}</span>
            <span className="cuenta__texto">{texto}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
