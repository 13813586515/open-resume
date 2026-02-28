import { Button, Empty, Popconfirm, Select, Space, Tooltip, message } from 'antd'
import { Observer, useObserver } from 'mobx-react-lite'
import moment from 'moment'
import { useEffect } from 'react'
import { useStore } from 'src/shared/storeProvider'
import { HistoryVersion, historyDB } from 'src/shared/historyDB'
import { Store } from '../../store'
import styles from './index.module.scss'

const TRIGGER_LABELS: Record<HistoryVersion['trigger'], string> = {
  auto: '自动保存',
  export_pdf: '导出PDF前',
  export_json: '导出JSON前',
  change_template: '切换模板前',
  import: '导入配置后',
  manual: '手动保存',
}

const AUTO_SAVE_INTERVALS = [
  { label: '关闭', value: 0 },
  { label: '1分钟', value: 1 },
  { label: '3分钟', value: 3 },
  { label: '5分钟', value: 5 },
  { label: '10分钟', value: 10 },
]

export const HistoryPanel = () => {
  const store = useStore<Store>()

  useEffect(() => {
    store.loadHistoryVersions()
    store.startAutoSave()
    return () => store.stopAutoSave()
  }, [store])

  return useObserver(() => (
    <div className={styles.index}>
      <div className={styles.header}>
        <div className={styles.title}>历史版本</div>
        <div className={styles.actions}>
          <Space>
            <Tooltip title="保存当前简历状态">
              <Button type="primary" size="small" onClick={() => store.saveVersion('manual')}>
                保存当前版本
              </Button>
            </Tooltip>
            <Select
              size="small"
              value={store.autoSaveInterval}
              onChange={(val) => store.setAutoSaveInterval(val)}
              options={AUTO_SAVE_INTERVALS}
              style={{ width: 100 }}
            />
          </Space>
        </div>
      </div>

      <Observer>
        {() => (
          <div className={styles.list}>
            {store.historyVersions.length === 0 ? (
              <Empty description="暂无历史版本" />
            ) : (
              store.historyVersions.map((v) => (
                <div
                  key={v.id}
                  className={`${styles.item} ${store.previewVersion?.id === v.id ? styles.active : ''}`}
                  onClick={() => store.previewHistoryVersion(v)}
                >
                  <div className={styles.info}>
                    <div className={styles.name}>{v.name || `版本 ${moment(v.timestamp).format('MM-DD HH:mm')}`}</div>
                    <div className={styles.meta}>
                      <span className={styles.trigger}>{TRIGGER_LABELS[v.trigger]}</span>
                      <span className={styles.time}>{moment(v.timestamp).format('YYYY-MM-DD HH:mm:ss')}</span>
                    </div>
                    <div className={styles.template}>{v.templateName}</div>
                  </div>
                  <div className={styles.actions}>
                    <Popconfirm
                      title="确定恢复此版本？"
                      description="恢复将覆盖当前数据，建议先保存当前版本"
                      onConfirm={(e) => {
                        e?.stopPropagation()
                        store.restoreVersion(v)
                      }}
                    >
                      <Button type="link" size="small" onClick={(e) => e.stopPropagation()}>
                        恢复
                      </Button>
                    </Popconfirm>
                    <Popconfirm
                      title="确定删除此版本？"
                      onConfirm={async (e) => {
                        e?.stopPropagation()
                        if (store.previewVersion?.id === v.id) {
                          store.previewHistoryVersion(null)
                        }
                        await historyDB.deleteVersion(v.id)
                        store.loadHistoryVersions()
                        message.success('已删除')
                      }}
                    >
                      <Button type="link" size="small" danger onClick={(e) => e.stopPropagation()}>
                        删除
                      </Button>
                    </Popconfirm>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </Observer>
    </div>
  ))
}
