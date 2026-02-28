const DB_NAME = 'ResumeVersionDB'
const DB_VERSION = 1
const STORE_NAME = 'versions'

export interface VersionSnapshot {
  id: string
  templateKey: string
  templateName: string
  data: unknown
  config: unknown
  createdAt: number
  triggerType: 'auto' | 'manual' | 'export_pdf' | 'export_json' | 'change_template' | 'import_config'
  description?: string
}

export interface VersionSettings {
  autoSaveEnabled: boolean
  autoSaveInterval: number // 分钟
  maxVersions: number
}

const DEFAULT_SETTINGS: VersionSettings = {
  autoSaveEnabled: true,
  autoSaveInterval: 5,
  maxVersions: 50,
}

class VersionHistoryDB {
  private db: IDBDatabase | null = null

  async init(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION)

      request.onerror = () => reject(request.error)
      request.onsuccess = () => {
        this.db = request.result
        resolve()
      }

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' })
          store.createIndex('templateKey', 'templateKey', { unique: false })
          store.createIndex('createdAt', 'createdAt', { unique: false })
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'key' })
        }
      }
    })
  }

  async saveVersion(snapshot: Omit<VersionSnapshot, 'id' | 'createdAt'>): Promise<VersionSnapshot> {
    if (!this.db) await this.init()

    const fullSnapshot: VersionSnapshot = {
      ...snapshot,
      id: `${snapshot.templateKey}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      createdAt: Date.now(),
    }

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([STORE_NAME], 'readwrite')
      const store = transaction.objectStore(STORE_NAME)
      const request = store.add(fullSnapshot)

      request.onsuccess = () => {
        this.cleanupOldVersions(snapshot.templateKey)
        resolve(fullSnapshot)
      }
      request.onerror = () => reject(request.error)
    })
  }

  async getVersions(templateKey: string): Promise<VersionSnapshot[]> {
    if (!this.db) await this.init()

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([STORE_NAME], 'readonly')
      const store = transaction.objectStore(STORE_NAME)
      const index = store.index('templateKey')
      const request = index.getAll(templateKey)

      request.onsuccess = () => {
        const versions = request.result as VersionSnapshot[]
        versions.sort((a, b) => b.createdAt - a.createdAt)
        resolve(versions)
      }
      request.onerror = () => reject(request.error)
    })
  }

  async getVersion(id: string): Promise<VersionSnapshot | null> {
    if (!this.db) await this.init()

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([STORE_NAME], 'readonly')
      const store = transaction.objectStore(STORE_NAME)
      const request = store.get(id)

      request.onsuccess = () => resolve(request.result || null)
      request.onerror = () => reject(request.error)
    })
  }

  async deleteVersion(id: string): Promise<void> {
    if (!this.db) await this.init()

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([STORE_NAME], 'readwrite')
      const store = transaction.objectStore(STORE_NAME)
      const request = store.delete(id)

      request.onsuccess = () => resolve()
      request.onerror = () => reject(request.error)
    })
  }

  async cleanupOldVersions(templateKey: string): Promise<void> {
    const settings = await this.getSettings()
    const versions = await this.getVersions(templateKey)

    if (versions.length > settings.maxVersions) {
      const toDelete = versions.slice(settings.maxVersions)
      for (const version of toDelete) {
        await this.deleteVersion(version.id)
      }
    }
  }

  async getSettings(): Promise<VersionSettings> {
    if (!this.db) await this.init()

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['settings'], 'readonly')
      const store = transaction.objectStore('settings')
      const request = store.get('versionSettings')

      request.onsuccess = () => {
        resolve(request.result?.value || DEFAULT_SETTINGS)
      }
      request.onerror = () => reject(request.error)
    })
  }

  async saveSettings(settings: VersionSettings): Promise<void> {
    if (!this.db) await this.init()

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['settings'], 'readwrite')
      const store = transaction.objectStore('settings')
      const request = store.put({ key: 'versionSettings', value: settings })

      request.onsuccess = () => resolve()
      request.onerror = () => reject(request.error)
    })
  }

  async clearAllVersions(templateKey: string): Promise<void> {
    const versions = await this.getVersions(templateKey)
    for (const version of versions) {
      await this.deleteVersion(version.id)
    }
  }
}

export const versionHistoryDB = new VersionHistoryDB()
