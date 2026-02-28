import { message } from 'antd'
import { saveAs } from 'file-saver'
import { toBlob } from 'html-to-image'
import { makeAutoObservable } from 'mobx'
import { openExportPDFHelp } from 'src/components/popups/exportPDFHelp'
import { router } from 'src/router'
import { showInfo } from 'src/shared/toast'
import { versionHistoryDB, VersionSettings } from 'src/shared/versionHistory'
import { appStore } from 'src/stores/app'
import { templates } from 'src/templates'
import { BaseTemplate } from 'src/templates/template'
import { toEditor } from './route'

export class Store {
  template: BaseTemplate

  grayPreview = false
  private autoSaveTimer: NodeJS.Timeout | null = null
  versionSettings: VersionSettings = {
    autoSaveEnabled: true,
    autoSaveInterval: 5,
    maxVersions: 50,
  }

  // 历史版本预览状态 - 只用于展示，不修改实际数据
  previewVersion: { data: unknown; config: unknown; createdAt: number } | null = null
  isPreviewing = false

  constructor(key: string) {
    this.template = templates.find((tmp) => tmp.key === key)!
    const state: any = router.location?.state

    this.template.importConfig(state?.config)
    this.template.importData(state?.data)

    if (!state) {
      showInfo('已自动填充初始信息')
    }

    makeAutoObservable(this, {
      template: false,
    })

    // 加载版本设置并启动自动保存
    this.loadVersionSettings()

    // 导入配置后保存快照
    if (state) {
      this.saveVersionSnapshot('import_config', '导入配置后自动保存')
    }

    // 暴露到全局以便VersionHistoryStore访问
    ;(window as any).__EDITOR_STORE__ = this
  }

  private async loadVersionSettings() {
    try {
      this.versionSettings = await versionHistoryDB.getSettings()
      this.startAutoSave()
    } catch (e) {
      console.error('加载版本设置失败:', e)
    }
  }

  private startAutoSave() {
    if (this.autoSaveTimer) {
      clearInterval(this.autoSaveTimer)
      this.autoSaveTimer = null
    }

    if (this.versionSettings.autoSaveEnabled) {
      const intervalMs = this.versionSettings.autoSaveInterval * 60 * 1000
      this.autoSaveTimer = setInterval(() => {
        this.saveVersionSnapshot('auto', '定时自动保存')
      }, intervalMs)
    }
  }

  async saveVersionSnapshot(
    triggerType: 'auto' | 'manual' | 'export_pdf' | 'export_json' | 'change_template' | 'import_config',
    description?: string
  ) {
    try {
      await versionHistoryDB.saveVersion({
        templateKey: this.template.key,
        templateName: this.template.name,
        data: this.template.exportData(),
        config: this.template.exportConfig(),
        triggerType,
        description,
      })
    } catch (e) {
      console.error('保存版本快照失败:', e)
    }
  }

  currentForm: 'data' | 'config' | 'template' | 'history' = 'data'

  get availableTemplates() {
    return templates.filter((t) => t.dataForm === this.template.dataForm && t.key !== this.template.key)
  }

  exportJson = async () => {
    // 导出前保存快照
    await this.saveVersionSnapshot('export_json', '导出JSON前自动保存')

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
    this.exportMenuOpen = false
    // 导出PDF前保存快照
    await this.saveVersionSnapshot('export_pdf', '导出PDF前自动保存')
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

      // 提前调用两次避免生成空白的页面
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

    // 切换模板前保存快照
    await this.saveVersionSnapshot('change_template', `切换模板前自动保存 (${this.template.name})`)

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

  rollbackToVersion = (data: unknown, config: unknown) => {
    this.template.importData(data as any)
    this.template.importConfig(config as any)
    // 回滚后不自动创建快照，避免冗余
    // 清除预览状态
    this.exitPreview()
  }

  previewVersionData = (data: unknown, config: unknown, createdAt: number) => {
    // 只设置预览状态，不修改实际数据
    this.previewVersion = { data, config, createdAt }
    this.isPreviewing = true
  }

  exitPreview = () => {
    this.previewVersion = null
    this.isPreviewing = false
  }

  dispose() {
    if (this.autoSaveTimer) {
      clearInterval(this.autoSaveTimer)
      this.autoSaveTimer = null
    }
  }
}
