# Image candidate dimension evidence

> Status: Focused implementation reference for issue #169.
> Owner: `src/editor/imageCandidateRanking.ts`; source adapters remain in `src/components/editor/editorImageSourcePickerItems.ts`.

Candidate dimensions describe evidence available before import. They do not certify
physical print quality or successful image decoding.

- **Measured:** positive safe-integer dimensions explicitly identified by a caller
  as decoded source pixels. The picker says `Measured dimensions`; the existing
  target-profile assessment is labeled `Print quality estimate`. Measuring pixels
  does not measure physical-slot DPI, print output or image sharpness.
- **Estimated:** valid numeric dimensions from Steam kind defaults, labels, URLs,
  HTML attributes or other discovery metadata. Unspecified provenance defaults to
  this state. Dimensions and aspect are labeled estimated, the badge is neutral
  `Resolution estimated`, and print quality is unverified. Discovery reasons that
  depend on dimensions also identify estimates.
- **Unknown:** absent, incomplete, nonpositive, fractional, nonfinite or unsafe
  integer dimensions. A measured/estimated claim cannot promote invalid values.
  Raster candidates remain neutral with `Resolution unknown`.

## Destination guidance

Steam and web discovery supply estimates. The shared web adapter also handles
company logo discovery, including the original candidate ID, selector, reasons,
preview and import URL. A PNG, WebP or SVG hint describes format capability.
It neither proves transparent pixels nor turns a scene into logo content.

For local Steam screenshots the existing local reader supplies the complete
file as the preview. A loaded card uses that image's natural dimensions.
While absent or unreadable the evidence stays unknown. No extra request,
decode or pixel scan is scheduled. Cards stay in their original order during
loading and the selected ID and keyboard focus stay put. Remote previews never
promote source estimates to measurements. Vector logo guidance refers to
format suitability only.

The editor supplies the destination from the slot, independently of editable
labels. Background, supporting art and Back screenshots compare against 3:2,
approximately 4:3 and 16:9 respectively. These are reference shapes. Crop
warnings describe what could happen **if filled** to that shape. Logo guidance
has no assumed frame. Print estimates use the existing long/short pixel
thresholds (1400/900 for backgrounds, 900/600 for supporting art and screenshots,
512/256 for logos). They do not measure final placed DPI or predict the crop in
a specific preset, frame or fit mode. A warning never prevents selection.

Candidates use descending destination score with ties in original order.
Source discovery, application by ID and file upload remain with their existing
owners. Game title controls that seed a Steam default and offer upload/restore,
and marks that only offer built-ins or upload, gain no new picker. Guidance
adds no project field and never changes preview or export geometry.
