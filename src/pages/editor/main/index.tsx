import { Checkbox, Spin, Alert } from 'antd'
import clsx from 'clsx'
import { Observer, useObserver } from 'mobx-react-lite'
import { Suspense, useEffect, useState } from 'react'
import { useStore } from 'src/shared/storeProvider'
import { templates } from 'src/templates'
import { BaseTemplate, TemplateProvider } from 'src/templates/template'
import { Store } from '../store'
import styles from './index.module.scss'

export const Main = () => {
  const store = useStore<Store>()

  const [previewTemplate, setPreviewTemplate] = useState<BaseTemplate | null>(null)

  useEffect(() => {
    const previewVersion = store.previewVersion
    if (!previewVersion) {
      setPreviewTemplate(null)
      return
    }

    const template = templates.find((t) => t.key === previewVersion.templateKey)
    if (!template) {
      setPreviewTemplate(null)
      return
    }

    const TemplateClass = template.constructor as new () => BaseTemplate
    const instance = new TemplateClass()
    instance.importConfig(previewVersion.config)
    instance.importData(previewVersion.data)
    setPreviewTemplate(instance)
  }, [store.previewVersion?.id])

  return useObserver(() => {
    const previewVersion = store.previewVersion
    const showPreview = previewVersion && previewTemplate

    const renderPreview = () => {
      if (!previewTemplate) return null
      const Provider = previewTemplate.provider
      return (
        <Provider>
          <previewTemplate.view />
        </Provider>
      )
    }

    return (
      <div className={styles.index}>
        {showPreview && (
          <div className={styles.previewBanner}>
            <Alert
              type="warning"
              message={`正在预览历史版本：${previewVersion.name}`}
              description="点击「恢复」按钮可回滚到此版本，或点击其他历史版本继续预览，或点击「数据」菜单返回编辑当前版本"
              showIcon
            />
          </div>
        )}
        <div className={styles.toolbar}>
          <Checkbox checked={store.grayPreview} onChange={(e) => (store.grayPreview = e.target.checked)}>
            黑白预览
          </Checkbox>
        </div>

        <div className={clsx(styles.content, store.grayPreview && styles.gray)}>
          <div id="template-view">
            <Suspense fallback={<Spin />}>
              {showPreview ? renderPreview() : <store.template.view></store.template.view>}
            </Suspense>
          </div>
        </div>
      </div>
    )
  })
}
