import { useContext, useEffect, useState } from 'react'
import { sampleArtwork, type ArtworkSwatch } from '../../image/artworkPalette.ts'
import { ArtworkColorSources, type ArtworkColorSource } from './artworkColorSources.ts'

type Target = { label: string; apply: (color: string) => void }

export function ArtworkPaletteControls({ targets }: { targets: Target[] }) {
  const { scope, images } = useContext(ArtworkColorSources)
  if (!images.length || !targets.length) return null
  return <Palette key={scope} images={images} targets={targets} />
}

function Palette({ images, targets }: { images: ArtworkColorSource[]; targets: Target[] }) {
  const [source, setSource] = useState<ArtworkColorSource | null>(null)
  const [field, setField] = useState(targets[0].label)
  const current = images.find(image => image.label === source?.label && image.url === source.url)
  if (source && !current) setSource(null)
  const target = targets.find(item => item.label === field)

  return (
    <span className="artwork-palette" role="group" aria-label="Artwork colors">
      <span className="artwork-palette-fields">
        <select
          aria-label="Sample colors from artwork"
          value={current?.label ?? ''}
          onChange={event => setSource(images.find(image => image.label === event.target.value) ?? null)}
        >
          <option value="">Choose art</option>
          {images.map(image => <option key={image.label}>{image.label}</option>)}
        </select>
        <span aria-hidden="true">→</span>
        <select
          aria-label="Apply swatch to"
          value={target?.label ?? ''}
          onChange={event => setField(event.target.value)}
        >
          {!target && <option value="" disabled>Choose field</option>}
          {targets.map(item => <option key={item.label}>{item.label}</option>)}
        </select>
      </span>
      {current ? (
        <Swatches key={current.label} source={current.url} target={target} />
      ) : (
        <span className="artwork-palette-status">Choose artwork to see colors</span>
      )}
    </span>
  )
}

function Swatches({ source, target }: { source: string; target?: Target }) {
  const [swatches, setSwatches] = useState<ArtworkSwatch[] | null>(null)
  useEffect(() => {
    let active = true
    void sampleArtwork(source).then(result => { if (active) setSwatches(result) })
    return () => { active = false }
  }, [source])

  if (!swatches?.length) {
    return (
      <span className="artwork-palette-status" role="status">
        {swatches ? 'No colors available. Use manual colors.' : 'Reading artwork…'}
      </span>
    )
  }
  return (
    <span className="artwork-palette-swatches">
      {swatches.map(({ tone, hex, ink }) => {
        const label = target ? `Apply ${tone} ${hex} to ${target.label}` : `${tone} ${hex}`
        return (
          <button key={hex} type="button" aria-label={label} title={label}
            disabled={!target} style={{ background: hex, color: ink }}
            onClick={() => target?.apply(hex)}
          >{tone}</button>
        )
      })}
    </span>
  )
}
