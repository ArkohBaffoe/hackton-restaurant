import QRCode from 'qrcode'

export function SectionStep({
  step,
  label,
}: {
  step: string
  label: string
}) {
  return (
    <div className="inline-flex items-center gap-2 text-xs text-muted">
      <span className="font-mono tabular-nums text-ember-ink">{step}</span>
      <span aria-hidden="true">·</span>
      <span>{label}</span>
    </div>
  )
}

export function RouteSignature({
  origin,
  destination = 'Accra',
  code,
  dark = false,
}: {
  origin: string
  destination?: string
  code?: string
  dark?: boolean
}) {
  const shortOrigin = origin.split(',')[0]?.trim() || origin
  return (
    <div
      className={`flex items-center gap-2 font-mono text-xs tabular-nums ${
        dark ? 'text-scene-secondary' : 'text-secondary'
      }`}
    >
      <span className={dark ? 'text-scene-text' : 'text-ink'}>{shortOrigin}</span>
      <span
        aria-hidden="true"
        className={`h-px flex-1 max-w-[40px] ${dark ? 'bg-scene-text/20' : 'bg-ink/15'}`}
      />
      <span
        aria-hidden="true"
        className="inline-block h-1.5 w-1.5 rounded-full bg-ember"
      />
      <span className={dark ? 'text-scene-text' : 'text-ink'}>{destination}</span>
      {code ? (
        <>
          <span aria-hidden="true" className={dark ? 'text-scene-muted' : 'text-muted'}>
            ·
          </span>
          <span>{code}</span>
        </>
      ) : null}
    </div>
  )
}

export async function QrCodeSvg({ value, size = 140 }: { value: string; size?: number }) {
  const svgString = await QRCode.toString(value, {
    type: 'svg',
    margin: 1,
    width: size,
    color: {
      dark: '#221b16',
      light: '#fffdf9',
    },
  })

  return (
    <div
      className="inline-block rounded-xl bg-surface p-2 hairline"
      style={{ width: size + 16, height: size + 16 }}
      aria-label={`Arrival QR code for ${value}`}
      dangerouslySetInnerHTML={{ __html: svgString }}
    />
  )
}
