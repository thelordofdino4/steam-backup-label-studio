async function openCatalog(databaseName: string, storeName: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1)
    request.onupgradeneeded = () => {
      const catalog = request.result.createObjectStore(storeName, { keyPath: 'id' })
      catalog.createIndex('nameKey', 'nameKey', { unique: true })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function listLayoutPresets<T extends { name: string }>(databaseName: string, storeName: string, validate: (value: unknown) => value is T): Promise<T[]> {
  const db = await openCatalog(databaseName, storeName)
  try {
    return await new Promise<T[]>((resolve,reject) => {
      const request = db.transaction(storeName).objectStore(storeName).getAll()
      request.onsuccess = () => resolve(request.result.filter(validate).sort((a,b) => a.name.localeCompare(b.name)))
      request.onerror = () => reject(request.error)
    })
  } finally { db.close() }
}

export async function storeLayoutPreset<T extends { id: string; name: string }>(databaseName: string, storeName: string, preset: T): Promise<T> {
  const db = await openCatalog(databaseName, storeName)
  try {
    await new Promise<void>((resolve,reject) => {
      const transaction = db.transaction(storeName, 'readwrite')
      transaction.objectStore(storeName).add({ ...preset, nameKey: preset.name.toLowerCase() })
      transaction.oncomplete = () => resolve()
      transaction.onabort = () => reject(new Error(transaction.error?.name === 'ConstraintError'
        ? 'A preset already uses that name. Choose a different name.' : 'The preset could not be saved on this device.'))
    })
    return preset
  } finally { db.close() }
}
