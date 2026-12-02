import { useEffect, useRef } from 'react'
import QRCode from 'qrcode'

export default function QrCanvas({ code, size = 132 }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    if (!canvasRef.current || !code) return
    QRCode.toCanvas(canvasRef.current, code, {
      width: size,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#071510', light: '#ffffff' },
    }).catch(() => {})
  }, [code, size])

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      role="img"
      aria-label={`Código QR de la entrada ${code}`}
      className="max-w-full"
    />
  )
}