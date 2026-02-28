import { makeAutoObservable } from 'mobx'
import { config } from 'src/config'
import { toEditor } from 'src/pages/editor/route'
import { chooseFile } from 'src/shared/func/chooseFile'
import { historyDB } from 'src/shared/historyDB'

export const appStore = new (class {
  print = false

  constructor() {
    makeAutoObservable(this)

    window.onbeforeprint = () => {
      this.print = true
    }

    window.onafterprint = () => {
      this.print = false
    }
  }

  callPrint = () => {
    this.print = true
    setTimeout(() => {
      window.print()
    })
  }

  importConfig = async () => {
    const files = await chooseFile({
      multiple: false,
      accept: '.json',
    })

    const file = files[0]
    const reader = new FileReader()
    reader.onloadend = async () => {
      const config = JSON.parse(reader.result as string)
      
      const version = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        timestamp: Date.now(),
        name: `导入版本 ${new Date().toLocaleString('zh-CN')}`,
        trigger: 'import' as const,
        templateKey: config.templateKey,
        templateName: config.templateName || config.templateKey,
        config: config.templateConfig?.config,
        data: config.templateConfig?.data,
      }
      await historyDB.addVersion(version)
      
      toEditor({
        params: { key: config.templateKey },
        data: config.templateConfig,
      })
    }
    reader.readAsText(file)
  }

  toGithub = () => {
    window.open(config.github)
  }
})()
