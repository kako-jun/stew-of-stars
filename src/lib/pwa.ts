// PWA の配線（Issue #16）。index.astro の module スクリプトが initPwa() を 1 回呼ぶ。
//
// - initInstallCapture(): beforeinstallprompt の預かり（head のインラインスクリプトが先に
//   預けている場合も引き取る）。インストール案内（InstallPrompt）が状態を読む。
// - Service Worker の登録と更新フローは本番ビルドでのみ行う（dev サーバーでは古いビルドの
//   キャッシュに悩まされるため。libra と同じ方針）。
// 煮込み中かどうかは Home が setPwaAppState() で documentElement の data 属性に知らせ、
// 更新フローはそれを見て「儀式の最中は再起動を待つ」判断をする。

import { initInstallCapture } from './install'
import {
  SW_UPDATE_STORAGE_KEY,
  createUpdateFlow,
  hasFilledFormInput,
  hideUpdateOverlay,
  showUpdateOverlay,
  watchServiceWorkerUpdate,
} from './pwaUpdate'

/** Home の画面状態を更新フローへ伝えるための data 属性名（documentElement.dataset.appState） */
export const APP_STATE_DATASET_KEY = 'appState'

/** Home が画面遷移のたびに呼ぶ。'cooking' の間、更新フローは再起動を無期限に待つ */
export function setPwaAppState(state: string): void {
  if (typeof document === 'undefined') return
  document.documentElement.dataset[APP_STATE_DATASET_KEY] = state
}

function isCookingNow(): boolean {
  return document.documentElement.dataset[APP_STATE_DATASET_KEY] === 'cooking'
}

export function initPwa(): void {
  initInstallCapture()

  if (!import.meta.env.PROD) return
  if (!('serviceWorker' in navigator)) return

  const updateFlow = createUpdateFlow({
    getActiveElement: () => document.activeElement,
    // 生年月日フォームに値が残っていれば、フォーカスが外れていても入力中として守る
    hasFilledInput: () => hasFilledFormInput(),
    isCooking: isCookingNow,
    now: () => Date.now(),
    readLastUpdatedAt: () => {
      try {
        const raw = sessionStorage.getItem(SW_UPDATE_STORAGE_KEY)
        const n = raw === null ? NaN : Number(raw)
        return Number.isFinite(n) ? n : null
      } catch {
        return null
      }
    },
    markUpdated: (at) => {
      try {
        sessionStorage.setItem(SW_UPDATE_STORAGE_KEY, String(at))
      } catch {
        // sessionStorage が使えなくても更新自体は進める
      }
    },
    showOverlay: () => showUpdateOverlay(),
    hideOverlay: () => hideUpdateOverlay(),
    reload: () => window.location.reload(),
    setTimeout: (fn, ms) => window.setTimeout(fn, ms),
  })

  // 初回 install（controller なし）かの判定は register() より前に取る
  const hadControllerAtStart = !!navigator.serviceWorker.controller
  navigator.serviceWorker
    .register('/sw.js', { scope: '/' })
    .then((registration) => {
      // 解除関数は捨てる: このページは常駐し、監視はページの寿命と同じなので解除する場面がない
      watchServiceWorkerUpdate(
        registration,
        updateFlow,
        navigator.serviceWorker,
        hadControllerAtStart
      )
    })
    .catch((error: unknown) => {
      console.error('Service Worker registration failed:', error)
    })
}
