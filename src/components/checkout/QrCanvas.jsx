import { QRCodeCanvas } from 'qrcode.react'

export default function QrCanvas({ code, size = 132 }) {
  return (
    <QRCodeCanvas
      value={code || ''}
      size={size}
      level="M"
      includeMargin={false}
      bgColor="#ffffff"
      fgColor="#071510"
      role="img"
      aria-label={`Código QR de la entrada ${code}`}
      className="max-w-full h-auto"
    />
  )
}
