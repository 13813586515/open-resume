import { makeAutoObservable } from 'mobx'
import { config } from 'src/config'
import { toEditor } from 'src/pages/editor/route'
import { chooseFile } from 'src/shared/func/chooseFile'

export let lastImportConfig: any = null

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
    reader.onloadend = () => {
      const parsed = JSON.parse(reader.result as string)
      lastImportConfig = parsed.templateConfig
      toEditor({
        params: { key: parsed.templateKey },
        data: { ...parsed.templateConfig, _isImport: true },
      })
    }
    reader.readAsText(file)
  }

  clearLastImportConfig = () => {
    lastImportConfig = null
  }

  toGithub = () => {
    window.open(config.github)
  }
})()
