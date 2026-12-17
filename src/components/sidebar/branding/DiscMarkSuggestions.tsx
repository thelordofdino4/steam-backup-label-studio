import type { TechnicalMarkValue } from '../../../project/projectTypes'

const credits = 'Packaging, manuals and credits'
const suggestions: Record<TechnicalMarkValue, { group: string; names: string[] }[]> = {
  audio: [
    { group: 'Disc audio', names: ['Dolby Digital', 'Dolby Digital 5.1', 'DTS', 'DTS 2.0 + Digital Out'] },
  ],
  surround: [
    { group: 'Disc surround', names: ['Dolby Surround', 'Dolby Pro Logic', 'Dolby Pro Logic II', 'DTS Digital Surround'] },
  ],
  codec: [
    { group: credits, names: ['Bink Video', 'DivX', 'DivX Certified'] },
  ],
  middleware: [
    { group: credits, names: [
      'Miles Sound System', 'Granny Animation', 'FMOD Studio', 'CRIWARE',
      'Havok', 'Havok Physics', 'Havok Navigation', 'Havok Cloth', 'Wwise',
    ] },
  ],
  technology: [
    { group: 'Disc technology', names: ['DirectX', 'DirectX Technology', 'THX', 'THX Certified Game'] },
    { group: 'PC ecosystem', names: ['Games for Windows', 'Games for Windows - LIVE'] },
    { group: credits, names: ['PhysX by NVIDIA', 'Unreal Engine', 'Unreal Technology', 'Unity'] },
  ],
}

export function DiscMarkSuggestions({ value, title, custom, category, onLabelChange }: {
  value: TechnicalMarkValue
  title: string
  custom: boolean
  category: string
  onLabelChange: (name: string) => void
}) {
  return (
    <>
      <label className="field-label spacing-top">
        Label suggestions
        <select
          aria-label={`Label suggestions for ${title}`}
          value=""
          onChange={(event) => {
            if (event.target.value) onLabelChange(event.target.value)
          }}
        >
          <option value="">Choose a card label…</option>
          {suggestions[value].map(({ group, names }) => (
            <optgroup key={group} label={group}>
              {names.map((name) => <option key={name} value={name}>{name}</option>)}
            </optgroup>
          ))}
        </select>
      </label>
      <p className="hint">
        Card labels never print. {custom
          ? 'Your uploaded image prints.'
          : `The generic ${category} mark prints. For an exact logo, choose Custom image and upload artwork you have permission to use.`}
      </p>
    </>
  )
}
