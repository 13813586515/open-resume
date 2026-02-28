import { message } from 'antd'
import { saveAs } from 'file-saver'
import { toBlob } from 'html-to-image'
import { makeAutoObservable, runInAction } from 'mobx'
import { openExportPDFHelp } from 'src/components/popups/exportPDFHelp'
import { router } from 'src/router'
import { HistoryVersion, historyDB } from 'src/shared/historyDB'
import { showInfo } from 'src/shared/toast'
import { appStore } from 'src/stores/app'
import { templates } from 'src/templates'
import { BaseTemplate } from 'src/templates/template'
import { toEditor } from './route'

const AUTO_SAVE_INTERVAL_KEY = 'resume-auto-save-interval'

export class Store {
  template: BaseTemplate

  grayPreview = false

  constructor(key: string) {
    this.template = templates.find((tmp) => tmp.key === key)!
    const state: any = router.location?.state

    this.template.importConfig(state?.config)
    this.template.importData(state?.data)

    if (!state) {
      showInfo('已自动填充初始信息')
    }

    const savedInterval = localStorage.getItem(AUTO_SAVE_INTERVAL_KEY)
    if (savedInterval) {
      this.autoSaveInterval = parseInt(savedInterval, 10)
    }

    makeAutoObservable(this, {
      template: false,
    })
  }

  currentForm: 'data' | 'config' | 'template' | 'history' = 'data'

  get availableTemplates() {
    return templates.filter((t) => t.dataForm === this.template.dataForm && t.key !== this.template.key)
  }

  historyVersions: HistoryVersion[] = []
  autoSaveInterval: number = 0
  private autoSaveTimer: ReturnType<typeof setInterval> | null = null

  previewVersion: HistoryVersion | null = null

  setAutoSaveInterval = (val: number) => {
    this.autoSaveInterval = val
    localStorage.setItem(AUTO_SAVE_INTERVAL_KEY, String(val))
    this.startAutoSave()
  }

  loadHistoryVersions = async () => {
    const versions = await historyDB.getAllVersions()
    runInAction(() => {
      this.historyVersions = versions
    })
  }

  saveVersion = async (trigger: HistoryVersion['trigger']) => {
    const version: HistoryVersion = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      timestamp: Date.now(),
      name: `版本 ${new Date().toLocaleString('zh-CN')}`,
      trigger,
      templateKey: this.template.key,
      templateName: this.template.name,
      config: this.template.exportConfig(),
      data: this.template.exportData(),
    }
    await historyDB.addVersion(version)
    await this.loadHistoryVersions()
    if (trigger === 'manual') {
      message.success('版本已保存')
    }
  }

  startAutoSave = () => {
    this.stopAutoSave()
    if (this.autoSaveInterval > 0) {
      this.autoSaveTimer = setInterval(() => {
        this.saveVersion('auto')
      }, this.autoSaveInterval * 60 * 1000)
    }
  }

  stopAutoSave = () => {
    if (this.autoSaveTimer) {
      clearInterval(this.autoSaveTimer)
      this.autoSaveTimer = null
    }
  }

  previewHistoryVersion = (version: HistoryVersion | null) => {
    this.previewVersion = version
  }

  restoreVersion = async (version: HistoryVersion) => {
    if (version.templateKey !== this.template.key) {
      toEditor({
        params: { key: version.templateKey },
        data: {
          config: version.config,
          data: version.data,
        },
      })
    } else {
      this.template.importConfig(version.config)
      this.template.importData(version.data)
      this.previewVersion = null
      message.success('已恢复版本')
    }
  }

  exportJson = async () => {
    await this.saveVersion('export_json')
    const config = this.template.exportConfig()
    const data = this.template.exportData()

    saveAs(
      new Blob(
        [
          JSON.stringify({
            templateKey: this.template.key,
            templateName: this.template.name,
            templateConfig: {
              config,
              data,
            },
          }),
        ],
        { type: 'text/plain;charset=utf-8' }
      ),
      `resume.json`
    )
  }

  exportMenuOpen = false

  exportPdf = async () => {
    await this.saveVersion('export_pdf')
    this.exportMenuOpen = false
    await openExportPDFHelp()
    appStore.callPrint()
  }

  exportPng = async () => {
    this.exportMenuOpen = false
    try {
      message.loading({
        key: 'exportPng',
        content: '正在导出为图片...',
      })
      const container = document.getElementById('template-view')!

      const options = {
        type: 'image/jpeg',
        cacheBust: true,
        canvasHeight: container.clientHeight,
        canvasWidth: container.clientWidth,
      }

      await toBlob(container, options)
      await toBlob(container, options)

      const data = await toBlob(container, options)
      saveAs(data!, 'resume.jpeg')
      message.destroy('exportPng')
    } catch (err: any) {
      message.error(err.message)
    }
  }

  changeTemplate = async (key: string) => {
    const targetTemplate = templates.find((it) => it.key === key)
    if (!targetTemplate) return

    await this.saveVersion('change_template')

    if (targetTemplate.dataForm === this.template.dataForm) {
      toEditor({
        params: { key },
        data: {
          data: this.template.exportData(),
        },
      })
    } else {
      toEditor({
        params: { key },
      })
    }
  }
}
