export interface HistorySnapshot {
  id?: number
  templateKey: string
  templateName: string
  name: string
  createdAt: number
  data: any
  config: any
}

const DB_NAME = 'open-resume-history'
const STORE_NAME = 'snapshots'
const DB_VERSION = 1

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onerror = () => reject(request.error)
    request.onsuccess = () => resolve(request.result)
    request.onupgradeneeded = (e) => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true })
        store.createIndex('templateKey', 'templateKey', { unique: false })
        store.createIndex('createdAt', 'createdAt', { unique: false })
      }
    }
  })
}

export async function saveSnapshot(snapshot: Omit<HistorySnapshot, 'id'>): Promise<number> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    const request = store.add(snapshot)
    request.onerror = () => reject(request.error)
    request.onsuccess = () => resolve(request.result as number)
    tx.oncomplete = () => db.close()
  })
}

export async function getSnapshots(templateKey?: string, limit = 50): Promise<HistorySnapshot[]> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly')
    const store = tx.objectStore(STORE_NAME)
    const index = store.index('createdAt')
    const range = templateKey ? undefined : undefined
    const request = index.openCursor(range, 'prev')
    const results: HistorySnapshot[] = []
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const cursor = request.result
      if (cursor && results.length < limit) {
        if (!templateKey || cursor.value.templateKey === templateKey) {
          results.push(cursor.value)
        }
        cursor.continue()
      } else {
        resolve(results)
      }
    }
    tx.oncomplete = () => db.close()
  })
}

export async function deleteSnapshot(id: number): Promise<void> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    const request = store.delete(id)
    request.onerror = () => reject(request.error)
    request.onsuccess = () => resolve()
    tx.oncomplete = () => db.close()
  })
}

export async function deleteOldSnapshots(templateKey: string, keepCount = 100): Promise<void> {
  const db = await openDB()
  const snapshots = await getSnapshots(templateKey, keepCount + 50)
  if (snapshots.length > keepCount) {
    const toDelete = snapshots.slice(keepCount)
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    for (const s of toDelete) {
      store.delete(s.id!)
    }
  }
  db.close()
}
