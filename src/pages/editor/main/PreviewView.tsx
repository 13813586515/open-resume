import { Spin } from 'antd'
import { Suspense, useMemo } from 'react'
import { templates } from 'src/templates'
import styles from './index.module.scss'

interface PreviewViewProps {
  templateKey: string
  data: unknown
  config: unknown
}

export const PreviewView: React.FC<PreviewViewProps> = ({ templateKey, data, config }) => {
  // 创建临时模板实例用于预览
  const previewElement = useMemo(() => {
    const TemplateClass = templates.find((t) => t.key === templateKey)?.constructor
    if (!TemplateClass) return null

    // 创建临时实例
    const tempTemplate = new (TemplateClass as any)()

    // 导入预览数据
    tempTemplate.importData(data)
    tempTemplate.importConfig(config)

    const View = tempTemplate.view
    const Provider = tempTemplate.provider

    return (
      <Provider>
        <View />
      </Provider>
    )
  }, [templateKey, data, config])

  return (
    <div className={styles.previewWrapper}>
      <Suspense fallback={<Spin />}>{previewElement}</Suspense>
    </div>
  )
}
