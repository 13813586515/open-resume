import { Button, Empty, List, Modal, Popconfirm, Switch, Tag, Tooltip, message } from 'antd'
import { Observer, useObserver } from 'mobx-react-lite'
import { useEffect, useState } from 'react'
import { VersionHistoryStore } from './VersionHistoryStore'
import styles from './index.module.scss'

interface VersionHistoryPanelProps {
  templateKey: string
  templateName: string
  onRollback: (data: unknown, config: unknown) => void
  onPreview?: (data: unknown, config: unknown, createdAt: number) => void
  isPreviewing?: boolean
  previewVersionTime?: number | null
}

const triggerTypeLabels: Record<string, string> = {
  auto: '自动保存',
  manual: '手动保存',
  export_pdf: '导出PDF前',
  export_json: '导出JSON前',
  change_template: '切换模板前',
  import_config: '导入配置后',
}

const triggerTypeColors: Record<string, string> = {
  auto: 'default',
  manual: 'blue',
  export_pdf: 'orange',
  export_json: 'green',
  change_template: 'purple',
  import_config: 'cyan',
}

export const VersionHistoryPanel: React.FC<VersionHistoryPanelProps> = ({
  templateKey,
  templateName,
  onRollback,
  onPreview,
  isPreviewing,
  previewVersionTime,
}) => {
  const [store] = useState(() => new VersionHistoryStore(templateKey))

  useEffect(() => {
    store.init()
  }, [store])

  const handleSaveCurrent = async () => {
    await store.saveCurrentVersion(templateName)
    message.success('已保存当前版本')
  }

  const handleRollback = (data: unknown, config: unknown, createdAt: number) => {
    Modal.confirm({
      title: '确认回滚',
      content: '回滚后将丢失当前未保存的修改，是否继续？',
      okText: '确认回滚',
      cancelText: '取消',
      onOk: () => {
        // 先切换到预览模式确保数据正确，然后回滚
        if (onPreview) {
          onPreview(data, config, createdAt)
        }
        onRollback(data, config)
        message.success('已回滚到选中版本')
      },
    })
  }

  const handlePreview = (data: unknown, config: unknown, createdAt: number) => {
    if (onPreview) {
      onPreview(data, config, createdAt)
    }
  }

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp)
    return date.toLocaleString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const formatFullTime = (timestamp: number) => {
    const date = new Date(timestamp)
    return date.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  }

  return useObserver(() => (
    <div className={styles.panel}>
      <div className={styles.header}>
        <h3 className={styles.title}>历史版本</h3>
        <Button type="primary" size="small" onClick={handleSaveCurrent} loading={store.saving}>
          保存当前版本
        </Button>
      </div>

      <div className={styles.settings}>
        <div className={styles.settingItem}>
          <span>自动保存</span>
          <Switch
            size="small"
            checked={store.settings.autoSaveEnabled}
            onChange={(checked) => store.updateSettings({ ...store.settings, autoSaveEnabled: checked })}
          />
        </div>
        {store.settings.autoSaveEnabled && (
          <div className={styles.settingItem}>
            <span>间隔 (分钟)</span>
            <select
              className={styles.select}
              value={store.settings.autoSaveInterval}
              onChange={(e) =>
                store.updateSettings({ ...store.settings, autoSaveInterval: Number(e.target.value) })
              }
            >
              <option value={1}>1</option>
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={15}>15</option>
              <option value={30}>30</option>
            </select>
          </div>
        )}
      </div>

      <div className={styles.list}>
        {store.versions.length === 0 ? (
          <Empty description="暂无历史版本" image={Empty.PRESENTED_IMAGE_SIMPLE} />
        ) : (
          <List
            dataSource={store.versions}
            renderItem={(version) => {
              const isActive = isPreviewing && previewVersionTime === version.createdAt
              return (
                <List.Item
                  className={`${styles.listItem} ${isActive ? styles.activeItem : ''}`}
                  onClick={() => handlePreview(version.data, version.config, version.createdAt)}
                  actions={[
                    <Button
                      key="rollback"
                      type="link"
                      size="small"
                      onClick={(e) => {
                        e.stopPropagation()
                        handleRollback(version.data, version.config, version.createdAt)
                      }}
                    >
                      回滚
                    </Button>,
                    <Popconfirm
                      key="delete"
                      title="确认删除"
                      description="删除后无法恢复，是否继续？"
                      onConfirm={(e) => {
                        e?.stopPropagation()
                        store.deleteVersion(version.id)
                      }}
                      okText="删除"
                      cancelText="取消"
                    >
                      <Button
                        type="link"
                        size="small"
                        danger
                        onClick={(e) => e.stopPropagation()}
                      >
                        删除
                      </Button>
                    </Popconfirm>,
                  ]}
                >
                  <List.Item.Meta
                    title={
                      <div className={styles.itemTitle}>
                        <Tooltip title={formatFullTime(version.createdAt)}>
                          <span className={styles.time}>{formatTime(version.createdAt)}</span>
                        </Tooltip>
                        <Tag size="small" color={triggerTypeColors[version.triggerType]}>
                          {triggerTypeLabels[version.triggerType]}
                        </Tag>
                        {isActive && <Tag size="small" color="blue">预览中</Tag>}
                      </div>
                    }
                    description={version.description || `${templateName}`}
                  />
                </List.Item>
              )
            }}
          />
        )}
      </div>
    </div>
  ))
}
