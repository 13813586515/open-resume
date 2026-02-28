import { Button, Checkbox, Spin, Tag } from 'antd'
import clsx from 'clsx'
import { useObserver } from 'mobx-react-lite'
import { Suspense } from 'react'
import { useStore } from 'src/shared/storeProvider'
import { Store } from '../store'
import styles from './index.module.scss'
import { PreviewView } from './PreviewView'

export const Main = () => {
  const store = useStore<Store>()

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp)
    return date.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  return useObserver(() => (
    <div className={styles.index}>
      {store.isPreviewing && store.previewVersion && (
        <div className={styles.previewBanner}>
          <div className={styles.previewInfo}>
            <Tag color="blue">预览模式</Tag>
            <span className={styles.previewTime}>版本时间: {formatTime(store.previewVersion.createdAt)}</span>
          </div>
          <div className={styles.previewActions}>
            <Button size="small" onClick={store.exitPreview}>
              退出预览
            </Button>
            <Button
              type="primary"
              size="small"
              onClick={() => {
                store.rollbackToVersion(store.previewVersion!.data, store.previewVersion!.config)
              }}
            >
              回滚到此版本
            </Button>
          </div>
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
            {store.isPreviewing && store.previewVersion ? (
              <PreviewView
                templateKey={store.template.key}
                data={store.previewVersion.data}
                config={store.previewVersion.config}
              />
            ) : (
              <store.template.view></store.template.view>
            )}
          </Suspense>
        </div>
      </div>
    </div>
  ))
}
