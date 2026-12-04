// PWA インストールの状態管理（Issue #16。libra の install.ts と同じ設計）。
//
// Chromium 系は、インストールを受け付けられるときに beforeinstallprompt を起動直後に出す。取りこぼすと
// 後から取り直せないので、index.astro の <head> 内インラインスクリプトが描画より前にイベントを預かり、
// このモジュールは initInstallCapture() でそれを引き取る（イベントがモジュール読み込み後に来る場合は
// 通常の addEventListener でも拾う）。
// このイベントが無い環境(iOS Safari など)は、ページのボタンからインストールできないので手順を示す。
// インストール済みかは「インストールした版で開いている(display-mode / iOS の navigator.standalone)」か
// appinstalled が届いたことで判断する。ただし通常タブで開いている既インストールの利用者は
// どちらの合図も無く、beforeinstallprompt も再送されないため manual(手順案内)に出続けてしまう。
// Chromium 系に getInstalledRelatedApps があれば、init 時に非同期で確認して補う(S-3)。

/** beforeinstallprompt のイベント(標準の型定義に無い) */
export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<unknown>
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

declare global {
  interface Window {
    /** index.astro のインラインスクリプトが beforeinstallprompt を預ける場所 */
    __stewInstallPromptEvent?: BeforeInstallPromptEvent | null
  }
  interface Navigator {
    /** Chromium 系のみ。インストール済みの関連アプリ（この PWA を含む）を返す */
    getInstalledRelatedApps?: () => Promise<Array<{ platform?: string; id?: string; url?: string }>>
  }
}

/** head のインラインスクリプトが、イベントを預けたときに発火させる通知名 */
export const INSTALL_PROMPT_READY_EVENT = 'stew:install-prompt-ready'

/**
 * installed: インストール済み / prompt: ボタンから端末の確認画面を出せる / manual: 手順を示す /
 * waiting: 確認画面を出している間と、承諾してから appinstalled が届くまで(何も出さない)
 */
export type InstallState = 'installed' | 'waiting' | 'prompt' | 'manual'

/** 手順の出し分け。ブラウザによってメニューの場所と、インストールできるかが違う */
export type InstallGuide = 'ios' | 'macSafari' | 'desktopFirefox' | 'browser'

// manifest の display は standalone。minimal-ui はブラウザ側の代替
const INSTALLED_DISPLAY_MODES = ['standalone', 'minimal-ui']

let deferred: BeforeInstallPromptEvent | null = null
let installedNow = false
/** getInstalledRelatedApps が「この PWA はインストール済み」と返したか（非同期に立つ） */
let relatedAppsInstalled = false
let waiting = false
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((listener) => listener())

function openedAsInstalledApp(): boolean {
  if ((window.navigator as Navigator & { standalone?: boolean }).standalone === true) return true
  if (typeof window.matchMedia !== 'function') return false
  return INSTALLED_DISPLAY_MODES.some(
    (mode) => window.matchMedia(`(display-mode: ${mode})`)?.matches === true
  )
}

export function getInstallState(): InstallState {
  if (installedNow || relatedAppsInstalled || openedAsInstalledApp()) return 'installed'
  if (waiting) return 'waiting'
  return deferred ? 'prompt' : 'manual'
}

export function getInstallGuide(): InstallGuide {
  const { userAgent, platform, maxTouchPoints } = window.navigator
  // iPadOS はデスクトップの Mac を名乗るので、タッチ点数で見分ける
  if (/iPhone|iPad|iPod/.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1)) {
    return 'ios'
  }
  // Mac の Safari だけが Version/ と Safari/ を持つ(Chrome・Edge は Version/ を持たない)
  if (/Macintosh/.test(userAgent) && /Version\/[\d.]+ Safari\//.test(userAgent)) return 'macSafari'
  // Android の Firefox はメニューから追加できるので、ほかのブラウザと同じ手順にする
  if (/Firefox\//.test(userAgent) && !/Android|Mobile|Tablet/.test(userAgent)) {
    return 'desktopFirefox'
  }
  return 'browser'
}

/** 状態が変わりうるとき(イベントが届いた・確認画面を使った)に呼ばれる。戻り値で購読をやめる */
export function subscribeInstallState(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** 端末の確認画面を出す。預かったイベントは 1 回しか使えないので手放す */
export async function promptInstall(): Promise<void> {
  const event = deferred
  if (!event) return
  deferred = null
  if (typeof window !== 'undefined' && window.__stewInstallPromptEvent === event) {
    window.__stewInstallPromptEvent = null
  }
  waiting = true
  notify()
  try {
    await event.prompt()
    const choice = await event.userChoice
    // 承諾されたら appinstalled を待つ。その間に手順を出すと、まだ操作が要るように見える
    if (choice.outcome !== 'accepted') waiting = false
  } catch {
    // 確認画面を出せなくても、手順の表示に切り替わるだけで伝達には影響しない
    waiting = false
  } finally {
    notify()
  }
}

/**
 * getInstalledRelatedApps で「通常タブで開いているが実はインストール済み」を補う。
 * API が無い・失敗した場合は何もしない（従来どおり manual / prompt の判断のまま）。
 * 結果は relatedAppsInstalled に反映して購読者へ知らせる。dispose 後は結果を捨てる。
 */
function checkInstalledRelatedApps(isDisposed: () => boolean): void {
  const getRelated = window.navigator.getInstalledRelatedApps
  if (typeof getRelated !== 'function') return
  getRelated.call(window.navigator).then(
    (apps) => {
      if (isDisposed()) return
      // platform が 'webapp' のものがこの PWA 自身のインストールを指す
      if (Array.isArray(apps) && apps.some((app) => app?.platform === 'webapp')) {
        relatedAppsInstalled = true
        notify()
      }
    },
    () => {
      // 取れなくても案内の出し方は変えない
    }
  )
}

/** 起動直後に 1 回呼ぶ。戻り値はテスト用の後始末(預かったイベントと状態も消す) */
export function initInstallCapture(): () => void {
  let disposed = false
  const takeStashed = () => {
    const stashed = window.__stewInstallPromptEvent
    if (stashed) {
      deferred = stashed
      installedNow = false
      waiting = false
      notify()
    }
  }
  const onBeforeInstallPrompt = (event: Event) => {
    // ブラウザ独自のミニ案内は出さず、ページ内の案内から出す
    event.preventDefault()
    deferred = event as BeforeInstallPromptEvent
    installedNow = false
    waiting = false
    notify()
  }
  const onInstalled = () => {
    deferred = null
    waiting = false
    installedNow = true
    if (window.__stewInstallPromptEvent) window.__stewInstallPromptEvent = null
    notify()
  }
  // head のインラインスクリプトが既に預けている場合があるので、まず引き取る
  takeStashed()
  checkInstalledRelatedApps(() => disposed)
  window.addEventListener(INSTALL_PROMPT_READY_EVENT, takeStashed)
  window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt)
  window.addEventListener('appinstalled', onInstalled)
  return () => {
    disposed = true
    window.removeEventListener(INSTALL_PROMPT_READY_EVENT, takeStashed)
    window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt)
    window.removeEventListener('appinstalled', onInstalled)
    deferred = null
    installedNow = false
    relatedAppsInstalled = false
    waiting = false
  }
}
