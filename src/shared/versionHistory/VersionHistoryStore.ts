import { makeAutoObservable, runInAction } from 'mobx'
import { VersionSettings, VersionSnapshot, versionHistoryDB } from './index'

export class VersionHistoryStore {
  versions: VersionSnapshot[] = []
  settings: VersionSettings = {
    autoSaveEnabled: true,
    autoSaveInterval: 5,
    maxVersions: 50,
  }
  loading = false
  saving = false
  private templateKey: string

  constructor(templateKey: string) {
    this.templateKey = templateKey
    makeAutoObservable(this)
  }

  async init() {
    await this.loadSettings()
    await this.loadVersions()
  }

  async loadVersions() {
    this.loading = true
    try {
      const versions = await versionHistoryDB.getVersions(this.templateKey)
      runInAction(() => {
        this.versions = versions
      })
    } finally {
      runInAction(() => {
        this.loading = false
      })
    }
  }

  async loadSettings() {
    const settings = await versionHistoryDB.getSettings()
    runInAction(() => {
      this.settings = settings
    })
  }

  async updateSettings(settings: VersionSettings) {
    await versionHistoryDB.saveSettings(settings)
    runInAction(() => {
      this.settings = settings
    })
  }

  async saveCurrentVersion(templateName: string, getData?: () => { data: unknown; config: unknown }) {
    this.saving = true
    try {
      let data, config
      if (getData) {
        const result = getData()
        data = result.data
        config = result.config
      } else {
        // 从localStorage或全局状态获取当前数据
        const editorStore = (window as any).__EDITOR_STORE__
        if (editorStore?.template) {
          data = editorStore.template.exportData()
          config = editorStore.template.exportConfig()
        } else {
          throw new Error('无法获取当前数据')
        }
      }

      await versionHistoryDB.saveVersion({
        templateKey: this.templateKey,
        templateName,
        data,
        config,
        triggerType: 'manual',
      })
      await this.loadVersions()
    } finally {
      runInAction(() => {
        this.saving = false
      })
    }
  }

  async deleteVersion(id: string) {
    await versionHistoryDB.deleteVersion(id)
    await this.loadVersions()
  }
}
