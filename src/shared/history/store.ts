import { makeAutoObservable } from 'mobx'
import { HistorySnapshot, deleteSnapshot, getSnapshots, saveSnapshot } from '.'

const AUTO_SAVE_KEY = 'open-resume-auto-save-interval'
const DEFAULT_INTERVAL = 5 * 60 * 1000

export const historyStore = new (class {
  snapshots: HistorySnapshot[] = []
  loading = false
  autoSaveInterval: number = DEFAULT_INTERVAL
  autoSaveEnabled: boolean = true

  private autoSaveTimer: ReturnType<typeof setInterval> | null = null

  constructor() {
    makeAutoObservable(this)
    this.loadSettings()
  }

  private loadSettings() {
    try {
      const saved = localStorage.getItem(AUTO_SAVE_KEY)
      if (saved) {
        const parsed = JSON.parse(saved)
        this.autoSaveInterval = parsed.interval ?? DEFAULT_INTERVAL
        this.autoSaveEnabled = parsed.enabled ?? true
      }
    } catch {}
  }

  private saveSettings() {
    localStorage.setItem(
      AUTO_SAVE_KEY,
      JSON.stringify({
        interval: this.autoSaveInterval,
        enabled: this.autoSaveEnabled,
      })
    )
  }

  setAutoSaveInterval(ms: number) {
    this.autoSaveInterval = ms
    this.saveSettings()
    if (this.autoSaveTimer) {
      this.stopAutoSave()
      this.startAutoSave(this.createSnapshotFn)
    }
  }

  setAutoSaveEnabled(enabled: boolean) {
    this.autoSaveEnabled = enabled
    this.saveSettings()
    if (enabled && this.createSnapshotFn) {
      this.startAutoSave(this.createSnapshotFn)
    } else {
      this.stopAutoSave()
    }
  }

  async loadSnapshots(templateKey?: string) {
    this.loading = true
    try {
      this.snapshots = await getSnapshots(templateKey)
    } finally {
      this.loading = false
    }
  }

  async createSnapshot(
    templateKey: string,
    templateName: string,
    data: any,
    config: any,
    name?: string
  ): Promise<number> {
    const snapshot: Omit<HistorySnapshot, 'id'> = {
      templateKey,
      templateName,
      name: name || new Date().toLocaleString('zh-CN'),
      createdAt: Date.now(),
      data,
      config,
    }
    const id = await saveSnapshot(snapshot)
    await this.loadSnapshots(templateKey)
    return id
  }

  async removeSnapshot(id: number, templateKey: string) {
    await deleteSnapshot(id)
    await this.loadSnapshots(templateKey)
  }

  private createSnapshotFn: (() => Promise<void>) | null = null

  startAutoSave(createFn: () => Promise<void>) {
    this.stopAutoSave()
    this.createSnapshotFn = createFn
    if (this.autoSaveEnabled && this.autoSaveInterval > 0) {
      this.autoSaveTimer = setInterval(() => {
        if (this.autoSaveEnabled) {
          createFn()
        }
      }, this.autoSaveInterval)
    }
  }

  stopAutoSave() {
    if (this.autoSaveTimer) {
      clearInterval(this.autoSaveTimer)
      this.autoSaveTimer = null
    }
    this.createSnapshotFn = null
  }
})()
