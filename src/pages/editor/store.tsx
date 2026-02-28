import { message } from 'antd'
import { saveAs } from 'file-saver'
import { toBlob } from 'html-to-image'
import { makeAutoObservable } from 'mobx'
import { openExportPDFHelp } from 'src/components/popups/exportPDFHelp'
import { historyStore } from 'src/shared/history/store'
import { router } from 'src/router'
import { showInfo } from 'src/shared/toast'
import { appStore, lastImportConfig } from 'src/stores/app'
import { templates } from 'src/templates'
import { BaseTemplate } from 'src/templates/template'
import { toEditor } from './route'

export class Store {
  template: BaseTemplate

  grayPreview = false

  previewData: any = null
  previewConfig: any = null
  isPreviewing = false

  constructor(key: string) {
    this.template = templates.find((tmp) => tmp.key === key)!
    const state: any = router.location?.state

    let realState = state
    if (state?._isImport === true) {
      const { _isImport, ...rest } = state
      realState = rest
      setTimeout(() => {
        this.saveSnapshot('导入新配置后')
      }, 100)
    }

    this.template.importConfig(realState?.config)
    this.template.importData(realState?.data)

    if (!state) {
      showInfo('已自动填充初始信息')
    }

    makeAutoObservable(this, {
      template: false,
    })
  }

  currentForm: 'data' | 'config' | 'template' | 'history' = 'data'

  get availableTemplates() {
    return templates.filter((t) => t.dataForm === this.template.dataForm && t.key !== this.template.key)
  }

  exportJson = async () => {
    const config = this.template.exportConfig()
    const data = this.template.exportData()

    await this.saveSnapshot('导出JSON前')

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

  saveSnapshot = async (reason?: string) => {
    try {
      const config = this.template.exportConfig()
      const data = this.template.exportData()
      const name = reason ? `${reason} - ${new Date().toLocaleString('zh-CN')}` : undefined
      await historyStore.createSnapshot(this.template.key, this.template.name, data, config, name)
    } catch (e) {
      console.error('保存快照失败', e)
    }
  }

  restoreSnapshot = (data: any, config: any) => {
    this.template.importData({ ...data })
    this.template.importConfig({ ...config })
    this.isPreviewing = false
    this.previewData = null
    this.previewConfig = null
    showInfo('已恢复历史版本')
  }

  previewSnapshot = (data: any, config: any) => {
    if (!this.isPreviewing) {
      this.previewData = this.template.exportData()
      this.previewConfig = this.template.exportConfig()
    }
    this.template.importData({ ...data })
    this.template.importConfig({ ...config })
    this.isPreviewing = true
  }

  exitPreview = () => {
    if (this.isPreviewing && this.previewData) {
      this.template.importData({ ...this.previewData })
      this.template.importConfig({ ...this.previewConfig })
    }
    this.isPreviewing = false
    this.previewData = null
    this.previewConfig = null
  }

  initAutoSave = () => {
    historyStore.startAutoSave(async () => {
      await this.saveSnapshot('自动保存')
    })
  }

  exportMenuOpen = false

  exportPdf = async () => {
    this.exportMenuOpen = false
    await this.saveSnapshot('导出PDF前')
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

    await this.saveSnapshot('切换模板前')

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
