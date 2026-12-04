// PWA 更新検知時の自動再起動（Issue #16。libra の pwaUpdate.ts と同じ設計を、このアプリの事情に合わせて簡約化）。
//
// 手書き Service Worker（public/sw.js）は install 完了時に自分で skipWaiting() し activate 時に
// clients.claim() するので、新しい版が入ると controllerchange が来る。ここはその controllerchange
// （または waiting な SW の検知）から「overlay を出す → 占いの最中なら待つ → reload」までを担う。
// libra との違い: 緊急状態の概念が無い代わりに、「煮込みアニメーションの表示中（儀式の最中）」を
// 無期限に待つ理由とし、生年月日の入力中は上限付きで待つ。結果画面は URL（?d=）から復元できるので
// 待つ理由にしない。
// DOM・SW・sessionStorage への依存は deps で受け取り、単体テストできるようにしている。実際の配線は pwa.ts。

/** reload ループ防止のクールダウン（ミリ秒）。 */
export const UPDATE_COOLDOWN_MS = 10_000
/** 直近の更新時刻（sessionStorage）のキー。 */
export const SW_UPDATE_STORAGE_KEY = 'stew:sw-update-time'
/** 入力中かどうかを見直す間隔（ミリ秒）。 */
export const DEFER_CHECK_INTERVAL_MS = 3_000
/** 入力中が続いても、これだけ待ったら更新を進める最大 defer 時間（ミリ秒）。煮込み中には適用しない。 */
export const MAX_DEFER_MS = 60_000
/** 更新確認（registration.update()）の定期間隔（ミリ秒）。 */
export const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000
/** overlay を見せてから reload するまでの猶予（ミリ秒）。controllerchange が来ない場合の fallback も兼ねる。 */
export const OVERLAY_DELAY_MS = 1_500
/** overlay 表示中に煮込み開始を見張る間隔（ミリ秒）。煮込みが始まったら 1 周期以内に overlay を外す。 */
export const OVERLAY_WATCH_INTERVAL_MS = 100

export const UPDATE_OVERLAY_TEXT = '新しいバージョンがあります。再起動します...'

/** 文字・数を入力する input の種類（スライダー等は入力中とみなさない）。 */
const TEXT_INPUT_TYPES = ['text', 'search', 'url', 'email', 'tel', 'password', 'number']

/** 直近のクールダウン期間内に既に更新を適用済みか。未来時刻（時計の巻き戻し）は cooldown とみなさない（sessionStorage の異常値で更新が永久に止まらないように）。 */
export function isUpdateCooldownActive(
  lastUpdatedAt: number | null,
  now: number,
  durationMs: number = UPDATE_COOLDOWN_MS
): boolean {
  if (lastUpdatedAt === null) return false
  const elapsed = now - lastUpdatedAt
  return elapsed >= 0 && elapsed < durationMs
}

/** 渡された要素が入力中（text 系 input / textarea / select / contentEditable）か。 */
export function isEditingElement(el: Element | null): boolean {
  if (!el) return false
  if (el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') return true
  if (el.tagName === 'INPUT') {
    const type = ((el as HTMLInputElement).type || 'text').toLowerCase()
    return TEXT_INPUT_TYPES.includes(type)
  }
  return (el as HTMLElement).isContentEditable === true
}

/**
 * フォーム内の text 系 input / textarea / select に未送信の値が残っているか。
 * isEditingElement はフォーカス中の要素しか見ないため、入力を終えてフォーカスを
 * 外しただけの状態（値は React state 側にしか無く、reload で消える）を取りこぼす。
 * その保護として「値が入っている」こと自体も入力中とみなす（N-5）。
 * select は isEditingElement がフォーカス中を入力中とみなすのと揃え、値が選ばれて
 * いれば数える。
 */
export function hasFilledFormInput(root: ParentNode = document): boolean {
  const fields = root.querySelectorAll('form input, form textarea, form select')
  for (const field of fields) {
    if (!isEditingElement(field)) continue
    if ((field as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement).value !== '')
      return true
  }
  return false
}

/**
 * まだ待つべきか。
 * - 煮込み中（儀式の最中）は上限なしで待つ
 * - 入力中（フォーカス中、または値が残っている）は deferredMs が上限に達したら false（無限 defer 防止）
 */
export function shouldContinueDeferring(
  state: { el: Element | null; cooking: boolean; filledInput?: boolean },
  deferredMs: number,
  maxDeferMs: number = MAX_DEFER_MS
): boolean {
  if (state.cooking) return true
  return (isEditingElement(state.el) || state.filledInput === true) && deferredMs < maxDeferMs
}

/** 更新フローを新たに開始してよいか（進行中なら false。cooldown より先に評価する一次ガード）。 */
export function canStartUpdateFlow(isApplying: boolean): boolean {
  return !isApplying
}

export interface UpdateFlowDeps {
  getActiveElement: () => Element | null
  /** フォームに未送信の値が残っているか（フォーカスが外れていても入力中とみなす） */
  hasFilledInput?: () => boolean
  /** 煮込みアニメーションの表示中か（Home が documentElement の data 属性で知らせる） */
  isCooking: () => boolean
  now: () => number
  readLastUpdatedAt: () => number | null
  markUpdated: (at: number) => void
  showOverlay: () => void
  /** 出した overlay を外す（最終確認で再 defer するとき） */
  hideOverlay: () => void
  reload: () => void
  setTimeout: (fn: () => void, ms: number) => unknown
}

export interface UpdateFlow {
  /** 更新を検知したときに呼ぶ。多重呼び出し・cooldown 中は無視される。開始したら true。 */
  trigger: (activate?: () => void) => boolean
  /** アンマウント等で止める。予約済みの処理は reload せずに終わる。 */
  dispose: () => void
}

export function createUpdateFlow(deps: UpdateFlowDeps): UpdateFlow {
  // reload でページごと消えるので、成功パスでは false に戻さない
  let applying = false
  let disposed = false
  let retryScheduled = false

  function trigger(activate?: () => void): boolean {
    if (disposed) return false
    if (!canStartUpdateFlow(applying)) return false
    const last = deps.readLastUpdatedAt()
    const now = deps.now()
    if (isUpdateCooldownActive(last, now)) {
      // 捨てずに、cooldown が明けたら 1 回だけ再試行する（ページごと 1 回。waiting が残り続けても reload ループにしない）。
      // 次回起動では新 SW が既に制御しているので、再試行できなくても更新は適用される
      if (!retryScheduled && last !== null) {
        retryScheduled = true
        deps.setTimeout(() => trigger(activate), Math.max(0, UPDATE_COOLDOWN_MS - (now - last)) + 1)
      }
      return false
    }
    applying = true

    let deferredMs = 0
    let activated = false
    const stateNow = () => ({
      el: deps.getActiveElement(),
      cooking: deps.isCooking(),
      filledInput: deps.hasFilledInput?.() ?? false,
    })
    const waitForIdle = () => {
      if (disposed) return
      const state = stateNow()
      if (shouldContinueDeferring(state, deferredMs)) {
        // 煮込み中は待ち時間を数えない（終わった直後に通常の保護なしで進まないように）
        if (state.cooking) deferredMs = 0
        else deferredMs += DEFER_CHECK_INTERVAL_MS
        deps.setTimeout(waitForIdle, DEFER_CHECK_INTERVAL_MS)
        return
      }
      deps.showOverlay()
      if (!activated) {
        activated = true
        activate?.()
      }
      // controllerchange 済み（または来ない）場合の両方をこの見張りで受ける。
      // overlay は操作を覆うので、表示中も短い間隔で煮込み開始を見張り、始まった瞬間に外す
      let elapsed = 0
      const watch = () => {
        if (disposed) return
        const state = stateNow()
        if (state.cooking) {
          deps.hideOverlay()
          waitForIdle()
          return
        }
        elapsed += OVERLAY_WATCH_INTERVAL_MS
        if (elapsed < OVERLAY_DELAY_MS) {
          deps.setTimeout(watch, OVERLAY_WATCH_INTERVAL_MS)
          return
        }
        // 最終確認: 入力中（上限未満）に戻っていたら overlay を外して待機に戻る（入力を飲まない）
        if (shouldContinueDeferring(state, deferredMs)) {
          deps.hideOverlay()
          waitForIdle()
          return
        }
        // cooldown の記録は reload の直前（検知時でなく）。defer 中の二重起動は applying で防ぐ
        deps.markUpdated(deps.now())
        deps.reload()
      }
      deps.setTimeout(watch, OVERLAY_WATCH_INTERVAL_MS)
    }
    waitForIdle()
    return true
  }

  return {
    trigger,
    dispose: () => {
      disposed = true
    },
  }
}

/** overlay を作って body に付ける（既にあれば何もしない）。 */
export function showUpdateOverlay(doc: Document = document): void {
  if (doc.getElementById('pwa-update-overlay')) return
  const overlay = doc.createElement('div')
  overlay.id = 'pwa-update-overlay'
  overlay.setAttribute('role', 'status')
  // 見た目は global.css の .pwa-update-overlay（夜空側の濃色＋金の細線）。色・寸法をここに直書きしない
  overlay.className = 'pwa-update-overlay'
  const message = doc.createElement('div')
  message.className = 'pwa-update-overlay-message'
  message.textContent = UPDATE_OVERLAY_TEXT
  overlay.appendChild(message)
  doc.body.appendChild(overlay)
}

/** overlay を外す（なければ何もしない）。 */
export function hideUpdateOverlay(doc: Document = document): void {
  doc.getElementById('pwa-update-overlay')?.remove()
}

/**
 * SW 登録後に呼ぶ配線。起動時・1 時間ごと・画面が visible に戻った時に update() を確認し、
 * controllerchange（初回 install 由来は除く）と waiting な SW を検知したら flow を起動する。
 * hadControllerAtStart は register() 呼び出し前に読んだ controller の有無（register 後に読むと、
 * 初回 install の claim 済みで true になり、初回でも reload してしまう恐れがある）。返り値は解除関数。
 */
export function watchServiceWorkerUpdate(
  registration: ServiceWorkerRegistration,
  flow: UpdateFlow,
  container: ServiceWorkerContainer = navigator.serviceWorker,
  hadControllerAtStart: boolean = !!container.controller,
  doc: Document = document
): () => void {
  // 初回 install の clients.claim() でも controllerchange は来るので、「元々 controller があった」
  // ときだけ更新とみなす
  let hadController = hadControllerAtStart

  const onControllerChange = () => {
    if (!hadController) {
      hadController = true
      return
    }
    flow.trigger()
  }
  container.addEventListener('controllerchange', onControllerChange)

  const handleWaiting = (worker: ServiceWorker | null) => {
    if (!worker || !container.controller) return
    flow.trigger(() => worker.postMessage({ type: 'SKIP_WAITING' }))
  }
  handleWaiting(registration.waiting)
  const onUpdateFound = () => {
    const installing = registration.installing
    if (!installing) return
    installing.addEventListener('statechange', () => {
      if (installing.state === 'installed') handleWaiting(registration.waiting)
    })
  }
  registration.addEventListener('updatefound', onUpdateFound)

  // 起動時・定期・visible 復帰時に更新を確認（オフライン等の失敗は無視）。
  // 長時間つけっぱなしの端末は起動時の 1 回だけでは新しい版に気づけない
  const checkUpdate = () => {
    registration.update().catch(() => {})
  }
  checkUpdate()
  const intervalId = setInterval(checkUpdate, UPDATE_CHECK_INTERVAL_MS)
  const onVisibility = () => {
    if (doc.visibilityState === 'visible') checkUpdate()
  }
  doc.addEventListener('visibilitychange', onVisibility)

  return () => {
    clearInterval(intervalId)
    doc.removeEventListener('visibilitychange', onVisibility)
    container.removeEventListener('controllerchange', onControllerChange)
    registration.removeEventListener('updatefound', onUpdateFound)
  }
}
