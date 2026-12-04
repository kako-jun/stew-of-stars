import { useState, useSyncExternalStore } from 'react'
import {
  getInstallGuide,
  getInstallState,
  promptInstall,
  subscribeInstallState,
  type InstallGuide,
} from '../lib/install'
import { Star4 } from './icons'

/** 「あとで」を押した記録（localStorage）のキー */
export const INSTALL_DISMISS_STORAGE_KEY = 'stew:install-dismissed-at'
/** 閉じてから再び案内を出すまでの間隔（30 日）。毎回出して煩くしないための抑制期間 */
export const INSTALL_DISMISS_SUPPRESS_MS = 30 * 24 * 60 * 60 * 1000

/** 閉じた記録が抑制期間内か（未来時刻は時計の巻き戻し等として抑制しない） */
export function isInstallDismissed(
  dismissedAt: number | null,
  now: number,
  suppressMs: number = INSTALL_DISMISS_SUPPRESS_MS
): boolean {
  if (dismissedAt === null) return false
  const elapsed = now - dismissedAt
  return elapsed >= 0 && elapsed < suppressMs
}

function readDismissedAt(): number | null {
  try {
    const raw = window.localStorage.getItem(INSTALL_DISMISS_STORAGE_KEY)
    const n = raw === null ? NaN : Number(raw)
    return Number.isFinite(n) ? n : null
  } catch {
    return null
  }
}

// libra の InstallSection と同じ手順文（プラットフォームごとの出し分けは lib/install.ts）
const STEPS: Record<InstallGuide, readonly string[]> = {
  ios: ['共有ボタンを押します。', '「ホーム画面に追加」を選びます。', '「追加」を押します。'],
  // macOS Sonoma 14 以降の Safari(https://support.apple.com/ja-jp/104996)
  macSafari: [
    '「ファイル」メニューを開きます。',
    '「Dockに追加」を選びます。',
    '「追加」を押します。',
  ],
  // デスクトップの Firefox は拡張機能なしではインストールできないので、できるブラウザへ案内する
  desktopFirefox: [
    'Chrome か Edge でこのページを開きます。',
    '開いた画面で、この欄の案内に従います。',
  ],
  browser: ['ブラウザのメニューを開きます。', '「インストール」か「ホーム画面に追加」を選びます。'],
}

/**
 * 入力画面の下部に置くインストール案内（Issue #16）。
 *
 * - ブラウザがインストールを受け付けるとき（prompt）はボタン 1 つで端末の確認画面を出す
 * - 受け付けない環境（manual）は手順を畳んで置き、開いた人だけが読む
 * - インストール済み・確認画面の表示中（installed / waiting）は何も出さない
 * - 「あとで」で閉じたら 30 日は出さない（占いのたびに煩くしない）
 * 置き場所は入力画面のみで、煮込み・結果の流れには割り込まない。
 */
export default function InstallPrompt() {
  const state = useSyncExternalStore(
    subscribeInstallState,
    getInstallState,
    // SSR 時は「インストール済み」扱いで何も描かない（hydration 後に実状態へ寄る）
    () => 'installed' as const
  )
  const [dismissedAt, setDismissedAt] = useState<number | null>(() =>
    typeof window === 'undefined' ? null : readDismissedAt()
  )
  const [guideOpen, setGuideOpen] = useState(false)

  if (state === 'installed' || state === 'waiting') return null
  if (isInstallDismissed(dismissedAt, Date.now())) return null

  const dismiss = () => {
    const now = Date.now()
    setDismissedAt(now)
    try {
      window.localStorage.setItem(INSTALL_DISMISS_STORAGE_KEY, String(now))
    } catch {
      // localStorage が使えなくても、この表示だけ閉じれば足りる
    }
  }

  return (
    <section
      aria-label="ホーム画面への追加"
      className="band-night reveal mt-7 px-5 py-6 text-center"
      style={{ animationDelay: '0.55s' }}
    >
      <p className="flex items-center justify-center gap-2 font-display text-[10px] font-semibold tracking-[0.4em] text-gold-bright">
        <Star4 className="h-3 w-3" />
        INSTALL
        <Star4 className="h-3 w-3" />
      </p>
      {state === 'prompt' ? (
        <>
          <p className="mt-3 leading-loose text-ivory">
            Stew of Stars をホーム画面に追加すると、アプリのように開けます。
          </p>
          <div className="mt-4 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => void promptInstall()}
              className="border border-gold-line bg-night-900 px-5 py-2.5 font-bold tracking-[0.12em] text-gold-bright transition-colors hover:border-gold-bright hover:text-ivory"
            >
              ホーム画面に追加
            </button>
            <button
              type="button"
              onClick={dismiss}
              className="px-3 py-2.5 text-sm text-ivory-mute underline-offset-4 transition-colors hover:text-ivory hover:underline"
            >
              あとで
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="mt-3 leading-loose text-ivory">
            ホーム画面への追加は、ブラウザのメニューから行えます。
          </p>
          <div className="mt-4 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setGuideOpen((open) => !open)}
              aria-expanded={guideOpen}
              className="border border-gold-line bg-night-900 px-5 py-2.5 font-bold tracking-[0.12em] text-gold-bright transition-colors hover:border-gold-bright hover:text-ivory"
            >
              追加のしかた
            </button>
            <button
              type="button"
              onClick={dismiss}
              className="px-3 py-2.5 text-sm text-ivory-mute underline-offset-4 transition-colors hover:text-ivory hover:underline"
            >
              あとで
            </button>
          </div>
          {guideOpen && (
            <ol className="mx-auto mt-5 max-w-sm list-decimal space-y-1.5 text-left leading-relaxed text-ivory marker:text-gold-bright">
              {STEPS[getInstallGuide()].map((step) => (
                <li key={step} className="pl-1">
                  {step}
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </section>
  )
}
