import type { MediaMarkValue } from './projectTypes'

// Case retains the six original choices and their source identities.
export const MEDIA_MARK_OPTIONS: Array<{ value: MediaMarkValue; label: string }> = [
  { value: 'bluRay', label: 'Blu-ray' },
  { value: 'dvd', label: 'DVD' },
  { value: 'dvdRom', label: 'DVD-ROM' },
  { value: 'cdRom', label: 'CD-ROM' },
  { value: 'dataDisc', label: 'Data Disc' },
  { value: 'installDisc', label: 'Install Disc' },
]

export const DISC_MEDIA_MARK_GROUPS: Array<{
  label: string
  options: typeof MEDIA_MARK_OPTIONS
}> = [
  { label: 'CD', options: [
    { value: 'compactDisc', label: 'Compact Disc' },
    { value: 'cdDa', label: 'CD-DA' },
    { value: 'cdRom', label: 'CD-ROM' },
    { value: 'cdText', label: 'CD TEXT' },
    { value: 'cdG', label: 'CD-G' },
    { value: 'cdMidi', label: 'CD-MIDI' },
    { value: 'cdExtra', label: 'CD EXTRA' },
  ] },
  { label: 'DVD', options: [
    { value: 'dvd', label: 'DVD' },
    { value: 'dvdRom', label: 'DVD-ROM' },
    { value: 'dvdVideo', label: 'DVD Video' },
  ] },
  { label: 'Blu-ray', options: [
    { value: 'bluRay', label: 'Blu-ray' },
    { value: 'bluRayPlain', label: 'Blu-ray (plain)' },
    { value: 'bdRom', label: 'BD-ROM' },
  ] },
  { label: 'Other', options: [
    { value: 'dataDisc', label: 'Data Disc' },
    { value: 'installDisc', label: 'Install Disc' },
  ] },
]

export const DISC_MEDIA_MARK_OPTIONS = DISC_MEDIA_MARK_GROUPS.flatMap((group) => group.options)
