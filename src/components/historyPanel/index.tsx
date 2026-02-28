import { Button, Empty, InputNumber, List, Modal, Switch, Tag, message } from 'antd'
import { DeleteOutlined, RollbackOutlined, SaveOutlined, EyeOutlined, EyeInvisibleOutlined } from '@ant-design/icons'
import { useObserver } from 'mobx-react-lite'
import { FC, useEffect } from 'react'
import { HistorySnapshot } from 'src/shared/history'
import { historyStore } from 'src/shared/history/store'
import styles from './index.module.scss'

interface Props {
  templateKey: string
  onRestore: (data: any, config: any) => void
  onPreview: (data: any, config: any) => void
  isPreviewing: boolean
  onExitPreview: () => void
  onSaveSnapshot: () => void
}

export const HistoryPanel: FC<Props> = ({ templateKey, onRestore, onPreview, isPreviewing, onExitPreview, onSaveSnapshot }) => {
  useEffect(() => {
    historyStore.loadSnapshots(templateKey)
    return () => {
      onExitPreview()
    }
  }, [templateKey, onExitPreview])

  const handleRestore = (item: HistorySnapshot) => {
    Modal.confirm({
      title: '确认恢复',
      content: `确定要恢复版本 "${item.name}" 吗？当前未保存的更改将丢失。`,
      okText: '确定',
      cancelText: '取消',
      onOk: () => {
        onRestore(item.data, item.config)
        historyStore.loadSnapshots(templateKey)
        message.success('已恢复历史版本')
      },
    })
  }

  const handleDelete = (id: number) => {
    Modal.confirm({
      title: '确认删除',
      content: '确定要删除这个版本吗？删除后无法恢复。',
      okText: '确定',
      cancelText: '取消',
      onOk: async () => {
        await historyStore.removeSnapshot(id, templateKey)
        message.success('已删除')
      },
    })
  }

  const handlePreview = (item: HistorySnapshot) => {
    onPreview(item.data, item.config)
  }

  const formatTime = (ts: number) => {
    return new Date(ts).toLocaleString('zh-CN')
  }

  return useObserver(() => (
    <div className={styles.history}>
      <div className={styles.actions}>
        <Button
          type="primary"
          icon={<SaveOutlined />}
          onClick={() => {
            onExitPreview()
            onSaveSnapshot()
            message.success('已保存当前版本')
          }}
        >
          保存当前版本
        </Button>
        {isPreviewing && (
          <Button icon={<EyeInvisibleOutlined />} onClick={onExitPreview}>
            退出预览
          </Button>
        )}
      </div>

      {isPreviewing && (
        <div className={styles.previewHint}>
          <EyeOutlined /> 正在预览历史版本，点击"退出预览"返回当前版本
        </div>
      )}

      <div className={styles.settings}>
        <div className={styles.settingItem}>
          <span>自动保存</span>
          <Switch
            checked={historyStore.autoSaveEnabled}
            onChange={(v) => historyStore.setAutoSaveEnabled(v)}
          />
        </div>
        {historyStore.autoSaveEnabled && (
          <div className={styles.settingItem}>
            <span>保存间隔</span>
            <InputNumber
              size="small"
              min={1}
              max={60 * 24}
              value={historyStore.autoSaveInterval / 1000 / 60}
              onChange={(v) => historyStore.setAutoSaveInterval((v || 5) * 60 * 1000)}
              addonAfter="分钟"
              style={{ width: 140 }}
            />
          </div>
        )}
      </div>

      {historyStore.loading ? (
        <div className={styles.loading}>加载中...</div>
      ) : historyStore.snapshots.length === 0 ? (
        <Empty description="暂无历史版本" />
      ) : (
        <List
          className={styles.list}
          dataSource={historyStore.snapshots}
          renderItem={(item) => (
            <List.Item className={styles.item}>
              <div className={styles.itemMain}>
                <div className={styles.itemName}>
                  {item.name}
                </div>
                <div className={styles.itemTime}>{formatTime(item.createdAt)}</div>
                <div className={styles.itemActions}>
                  <Button
                    type="link"
                    size="small"
                    icon={<EyeOutlined />}
                    onClick={() => handlePreview(item)}
                  >
                    预览
                  </Button>
                  <Button
                    type="link"
                    size="small"
                    icon={<RollbackOutlined />}
                    onClick={() => handleRestore(item)}
                  >
                    恢复
                  </Button>
                  <Button
                    type="link"
                    size="small"
                    danger
                    icon={<DeleteOutlined />}
                    onClick={() => handleDelete(item.id!)}
                  >
                    删除
                  </Button>
                </div>
              </div>
            </List.Item>
          )}
        />
      )}
    </div>
  ))
}
