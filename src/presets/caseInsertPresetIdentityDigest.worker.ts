import { createCaseInsertPresetIdentityDigest } from './caseInsertPresetIdentityDigest.ts'

self.onmessage = (event: MessageEvent<string>) => {
  self.postMessage(createCaseInsertPresetIdentityDigest(event.data))
}
