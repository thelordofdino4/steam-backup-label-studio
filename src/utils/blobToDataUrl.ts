export function blobToDataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()

    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result)
        return
      }

      reject(new Error('Could not convert image asset to a data URL.'))
    }

    reader.onerror = () => reject(new Error('Could not convert image asset to a data URL.'))
    reader.readAsDataURL(blob)
  })
}
