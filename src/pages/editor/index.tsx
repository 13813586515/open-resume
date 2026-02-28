import clsx from 'clsx'
import { Observer } from 'mobx-react-lite'
import { useParams } from 'oh-router-react'
import { useEffect, useMemo } from 'react'
import { StoreProvider } from 'src/shared/storeProvider'
import { appStore } from 'src/stores/app'
import { Aside } from './aside'
import { Header } from './header'
import styles from './index.module.scss'
import { Main } from './main'
import { Params } from './route'
import { Store } from './store'

export const EditorPage = () => {
  const { key } = useParams<Params>()
  const store = useMemo(() => {
    return new Store(key!)
  }, [key])
  const Provider = useMemo(() => store.template.provider, [store])

  useEffect(() => {
    const checkState = () => {
      const state = (window as any).history.state?.usr
      if (state && (state.config || state.data)) {
        if (state.config) {
          store.template.importConfig(state.config)
        }
        if (state.data) {
          store.template.importData(state.data)
        }
      }
    }
    
    window.addEventListener('popstate', checkState)
    return () => window.removeEventListener('popstate', checkState)
  }, [store])

  return (
    <StoreProvider value={store}>
      <Provider>
        <Observer>
          {() => (
            <div className={styles.index}>
              {appStore.print ? (
                <store.template.view></store.template.view>
              ) : (
                <div className={clsx(styles.main)}>
                  <Header />
                  <Aside />
                  <Main />
                </div>
              )}
            </div>
          )}
        </Observer>
      </Provider>
    </StoreProvider>
  )
}
