import { describe, expect, it, vi } from 'vitest'
import {
  DEFER_CHECK_INTERVAL_MS,
  MAX_DEFER_MS,
  OVERLAY_DELAY_MS,
  OVERLAY_WATCH_INTERVAL_MS,
  UPDATE_CHECK_INTERVAL_MS,
  UPDATE_COOLDOWN_MS,
  canStartUpdateFlow,
  createUpdateFlow,
  hasFilledFormInput,
  hideUpdateOverlay,
  isEditingElement,
  isUpdateCooldownActive,
  shouldContinueDeferring,
  showUpdateOverlay,
  watchServiceWorkerUpdate,
} from './pwaUpdate'

describe('isUpdateCooldownActive', () => {
  it('未更新・期間経過後は false、期間内は true、未来時刻は false', () => {
    expect(isUpdateCooldownActive(null, 1000)).toBe(false)
    expect(isUpdateCooldownActive(1000, 1000 + UPDATE_COOLDOWN_MS - 1)).toBe(true)
    expect(isUpdateCooldownActive(1000, 1000 + UPDATE_COOLDOWN_MS)).toBe(false)
    expect(isUpdateCooldownActive(5000, 1000)).toBe(false) // 未来時刻は cooldown としない
  })
})

describe('isEditingElement / shouldContinueDeferring', () => {
  it('textarea・number を含む text 系 input・select・contentEditable は入力中、range/checkbox/button は違う', () => {
    const mk = (html: string) => {
      const d = document.createElement('div')
      d.innerHTML = html
      return d.firstElementChild as Element
    }
    expect(isEditingElement(null)).toBe(false)
    expect(isEditingElement(mk('<textarea></textarea>'))).toBe(true)
    expect(isEditingElement(mk('<input type="text">'))).toBe(true)
    expect(isEditingElement(mk('<input type="number">'))).toBe(true)
    expect(isEditingElement(mk('<input>'))).toBe(true)
    expect(isEditingElement(mk('<select></select>'))).toBe(true)
    expect(isEditingElement(mk('<input type="range">'))).toBe(false)
    expect(isEditingElement(mk('<input type="checkbox">'))).toBe(false)
    expect(isEditingElement(mk('<button></button>'))).toBe(false)
    const ce = mk('<div></div>') as HTMLElement
    Object.defineProperty(ce, 'isContentEditable', { value: true })
    expect(isEditingElement(ce)).toBe(true)
  })

  it('入力中でも上限に達したら待たない', () => {
    const ta = document.createElement('textarea')
    expect(shouldContinueDeferring({ el: ta, cooking: false }, 0)).toBe(true)
    expect(shouldContinueDeferring({ el: ta, cooking: false }, MAX_DEFER_MS - 1)).toBe(true)
    expect(shouldContinueDeferring({ el: ta, cooking: false }, MAX_DEFER_MS)).toBe(false)
    expect(shouldContinueDeferring({ el: null, cooking: false }, 0)).toBe(false)
  })

  it('煮込み中は上限なしで待つ', () => {
    expect(shouldContinueDeferring({ el: null, cooking: true }, MAX_DEFER_MS * 100)).toBe(true)
    expect(shouldContinueDeferring({ el: null, cooking: false }, MAX_DEFER_MS * 100)).toBe(false)
  })

  it('canStartUpdateFlow は進行中なら false', () => {
    expect(canStartUpdateFlow(false)).toBe(true)
    expect(canStartUpdateFlow(true)).toBe(false)
  })

  it('フォーカスが無くても、値が残っていれば入力中として待つ（N-5）', () => {
    expect(shouldContinueDeferring({ el: null, cooking: false, filledInput: true }, 0)).toBe(true)
    expect(
      shouldContinueDeferring({ el: null, cooking: false, filledInput: true }, MAX_DEFER_MS)
    ).toBe(false)
    expect(shouldContinueDeferring({ el: null, cooking: false, filledInput: false }, 0)).toBe(
      false
    )
  })
})

describe('hasFilledFormInput（N-5）', () => {
  it('フォーム内の text 系 input / textarea に値があれば true、空なら false', () => {
    const form = document.createElement('form')
    form.innerHTML =
      '<input type="number" id="y"><input type="number" id="m"><textarea></textarea>'
    document.body.appendChild(form)
    expect(hasFilledFormInput()).toBe(false)
    ;(form.querySelector('#m') as HTMLInputElement).value = '7'
    expect(hasFilledFormInput()).toBe(true)
    ;(form.querySelector('#m') as HTMLInputElement).value = ''
    expect(hasFilledFormInput()).toBe(false)
    ;(form.querySelector('textarea') as HTMLTextAreaElement).value = 'x'
    expect(hasFilledFormInput()).toBe(true)
    form.remove()
  })

  it('フォーム内の select に値が選ばれていれば true、未選択（空値）なら false', () => {
    const form = document.createElement('form')
    form.innerHTML =
      '<select><option value="">選択してください</option><option value="am">午前</option></select>'
    document.body.appendChild(form)
    expect(hasFilledFormInput()).toBe(false)
    ;(form.querySelector('select') as HTMLSelectElement).value = 'am'
    expect(hasFilledFormInput()).toBe(true)
    form.remove()
  })

  it('フォーム外の input や checkbox の値は数えない', () => {
    const outside = document.createElement('input')
    outside.value = '1990'
    document.body.appendChild(outside)
    const form = document.createElement('form')
    form.innerHTML = '<input type="checkbox">'
    document.body.appendChild(form)
    ;(form.querySelector('input') as HTMLInputElement).checked = true
    expect(hasFilledFormInput()).toBe(false)
    outside.remove()
    form.remove()
  })
})

function makeFlow(
  overrides: {
    active?: () => Element | null
    filled?: () => boolean
    cooking?: () => boolean
    last?: number | null
  } = {}
) {
  vi.useFakeTimers()
  let last: number | null = overrides.last ?? null
  const calls = { overlay: 0, hidden: 0, reload: 0, marks: [] as number[] }
  const flow = createUpdateFlow({
    getActiveElement: overrides.active ?? (() => null),
    hasFilledInput: overrides.filled ?? (() => false),
    isCooking: overrides.cooking ?? (() => false),
    now: () => Date.now(),
    readLastUpdatedAt: () => last,
    markUpdated: (at) => {
      last = at
      calls.marks.push(at)
    },
    showOverlay: () => void calls.overlay++,
    hideOverlay: () => void calls.hidden++,
    reload: () => void calls.reload++,
    setTimeout: (fn, ms) => setTimeout(fn, ms),
  })
  return { flow, calls }
}

describe('createUpdateFlow', () => {
  it('待つ理由が無ければ overlay を出し、猶予後に 1 回だけ reload する', () => {
    const { flow, calls } = makeFlow()
    expect(flow.trigger()).toBe(true)
    expect(calls.overlay).toBe(1)
    expect(calls.reload).toBe(0)
    vi.advanceTimersByTime(OVERLAY_DELAY_MS)
    expect(calls.reload).toBe(1)
    vi.advanceTimersByTime(60_000)
    expect(calls.reload).toBe(1)
    vi.useRealTimers()
  })

  it('進行中の二重起動は無視する', () => {
    const { flow, calls } = makeFlow()
    expect(flow.trigger()).toBe(true)
    expect(flow.trigger()).toBe(false)
    vi.advanceTimersByTime(OVERLAY_DELAY_MS)
    expect(calls.reload).toBe(1)
    expect(calls.overlay).toBe(1)
    vi.useRealTimers()
  })

  it('cooldown 中は開始しない（reload ループ防止）。明けたら 1 回だけ再試行して reload する', () => {
    vi.useFakeTimers()
    vi.setSystemTime(100_000)
    const { flow, calls } = makeFlow({ last: Date.now() - 1000 })
    expect(flow.trigger()).toBe(false)
    expect(flow.trigger()).toBe(false)
    vi.advanceTimersByTime(OVERLAY_DELAY_MS * 2)
    expect(calls.overlay).toBe(0)
    expect(calls.reload).toBe(0)
    vi.advanceTimersByTime(UPDATE_COOLDOWN_MS)
    expect(calls.overlay).toBe(1)
    vi.advanceTimersByTime(OVERLAY_DELAY_MS)
    expect(calls.reload).toBe(1)
    vi.useRealTimers()
  })

  it('入力中は overlay も reload も出さず、入力が終わってから進む', () => {
    let el: Element | null = document.createElement('textarea')
    const { flow, calls } = makeFlow({ active: () => el })
    flow.trigger()
    vi.advanceTimersByTime(DEFER_CHECK_INTERVAL_MS * 3)
    expect(calls.overlay).toBe(0)
    expect(calls.reload).toBe(0)
    el = null
    vi.advanceTimersByTime(DEFER_CHECK_INTERVAL_MS)
    expect(calls.overlay).toBe(1)
    vi.advanceTimersByTime(OVERLAY_DELAY_MS)
    expect(calls.reload).toBe(1)
    vi.useRealTimers()
  })

  it('フォーカスが外れていても値が残っていれば待ち、消えてから進む。上限の効きも同じ（N-5）', () => {
    let filled = true
    const { flow, calls } = makeFlow({ filled: () => filled })
    flow.trigger()
    vi.advanceTimersByTime(DEFER_CHECK_INTERVAL_MS * 3)
    expect(calls.overlay).toBe(0)
    expect(calls.reload).toBe(0)
    filled = false
    vi.advanceTimersByTime(DEFER_CHECK_INTERVAL_MS)
    expect(calls.overlay).toBe(1)
    vi.advanceTimersByTime(OVERLAY_DELAY_MS)
    expect(calls.reload).toBe(1)
    vi.useRealTimers()

    const capped = makeFlow({ filled: () => true })
    capped.flow.trigger()
    vi.advanceTimersByTime(MAX_DEFER_MS + DEFER_CHECK_INTERVAL_MS)
    expect(capped.calls.overlay).toBe(1)
    vi.advanceTimersByTime(OVERLAY_DELAY_MS)
    expect(capped.calls.reload).toBe(1)
    vi.useRealTimers()
  })

  it('入力中が続いても上限で強制的に進む', () => {
    const { flow, calls } = makeFlow({ active: () => document.createElement('input') })
    flow.trigger()
    vi.advanceTimersByTime(MAX_DEFER_MS + DEFER_CHECK_INTERVAL_MS)
    expect(calls.overlay).toBe(1)
    vi.advanceTimersByTime(OVERLAY_DELAY_MS)
    expect(calls.reload).toBe(1)
    vi.useRealTimers()
  })

  it('煮込み中は上限なしで待ち、終わってから進む', () => {
    let cooking = true
    const { flow, calls } = makeFlow({ cooking: () => cooking })
    flow.trigger()
    vi.advanceTimersByTime(MAX_DEFER_MS * 10)
    expect(calls.overlay).toBe(0)
    expect(calls.reload).toBe(0)
    cooking = false
    vi.advanceTimersByTime(DEFER_CHECK_INTERVAL_MS)
    expect(calls.overlay).toBe(1)
    vi.advanceTimersByTime(OVERLAY_DELAY_MS)
    expect(calls.reload).toBe(1)
    vi.useRealTimers()
  })

  it('煮込みが長引いても入力中の上限は消費しない（終わった直後、入力中なら再び上限まで待つ）', () => {
    let cooking = true
    const { flow, calls } = makeFlow({
      cooking: () => cooking,
      active: () => document.createElement('input'),
    })
    flow.trigger()
    vi.advanceTimersByTime(MAX_DEFER_MS * 5)
    cooking = false
    vi.advanceTimersByTime(DEFER_CHECK_INTERVAL_MS * 3)
    expect(calls.overlay).toBe(0)
    vi.advanceTimersByTime(MAX_DEFER_MS)
    expect(calls.overlay).toBe(1)
    vi.useRealTimers()
  })

  it('overlay 表示中に煮込みが始まったら overlay を外して待機に戻り、終わってから進む。activate は 1 回だけ', () => {
    let cooking = false
    const { flow, calls } = makeFlow({ cooking: () => cooking })
    const activate = vi.fn()
    flow.trigger(activate)
    expect(calls.overlay).toBe(1)
    expect(activate).toHaveBeenCalledTimes(1)
    cooking = true
    vi.advanceTimersByTime(OVERLAY_WATCH_INTERVAL_MS)
    expect(calls.hidden).toBe(1)
    expect(calls.reload).toBe(0)
    vi.advanceTimersByTime(MAX_DEFER_MS * 5)
    expect(calls.reload).toBe(0)
    cooking = false
    vi.advanceTimersByTime(DEFER_CHECK_INTERVAL_MS)
    expect(calls.overlay).toBe(2)
    vi.advanceTimersByTime(OVERLAY_DELAY_MS)
    expect(calls.reload).toBe(1)
    expect(activate).toHaveBeenCalledTimes(1)
    vi.useRealTimers()
  })

  it('cooldown 明けの再試行でも activate（SKIP_WAITING の引き金）を渡す（N-6）', () => {
    vi.useFakeTimers()
    vi.setSystemTime(100_000)
    const { flow, calls } = makeFlow({ last: Date.now() - 1000 })
    const activate = vi.fn()
    expect(flow.trigger(activate)).toBe(false)
    expect(activate).not.toHaveBeenCalled()
    vi.advanceTimersByTime(UPDATE_COOLDOWN_MS)
    // 再試行がフローを開始し、overlay の段階で activate が 1 回だけ呼ばれる
    expect(calls.overlay).toBe(1)
    expect(activate).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(OVERLAY_DELAY_MS)
    expect(calls.reload).toBe(1)
    expect(activate).toHaveBeenCalledTimes(1)
    vi.useRealTimers()
  })

  it('cooldown は reload の直前に記録する（検知時・defer 中は記録しない）', () => {
    const { flow, calls } = makeFlow({ active: () => document.createElement('textarea') })
    flow.trigger()
    expect(calls.marks).toHaveLength(0)
    vi.advanceTimersByTime(MAX_DEFER_MS + DEFER_CHECK_INTERVAL_MS + OVERLAY_DELAY_MS)
    expect(calls.reload).toBe(1)
    expect(calls.marks).toHaveLength(1)
    vi.useRealTimers()
  })

  it('dispose 後は reload しない（待機中・猶予中とも）', () => {
    const a = makeFlow({ active: () => document.createElement('textarea') })
    a.flow.trigger()
    a.flow.dispose()
    vi.advanceTimersByTime(MAX_DEFER_MS * 2)
    expect(a.calls.overlay).toBe(0)
    expect(a.calls.reload).toBe(0)
    vi.useRealTimers()

    const b = makeFlow()
    b.flow.trigger()
    b.flow.dispose()
    vi.advanceTimersByTime(OVERLAY_DELAY_MS)
    expect(b.calls.reload).toBe(0)
    expect(b.flow.trigger()).toBe(false)
    vi.useRealTimers()
  })

  it('activate は overlay 表示時（待機が終わってから）に呼ぶ', () => {
    let el: Element | null = document.createElement('textarea')
    const { flow } = makeFlow({ active: () => el })
    const activate = vi.fn()
    flow.trigger(activate)
    vi.advanceTimersByTime(DEFER_CHECK_INTERVAL_MS)
    expect(activate).not.toHaveBeenCalled()
    el = null
    vi.advanceTimersByTime(DEFER_CHECK_INTERVAL_MS)
    expect(activate).toHaveBeenCalledTimes(1)
    vi.useRealTimers()
  })
})

describe('showUpdateOverlay / hideUpdateOverlay', () => {
  it('日本語の文言を 1 つだけ表示し、外せる', () => {
    showUpdateOverlay()
    showUpdateOverlay()
    const els = document.querySelectorAll('#pwa-update-overlay')
    expect(els).toHaveLength(1)
    expect(els[0].textContent).toBe('新しいバージョンがあります。再起動します...')
    // 色・寸法は直書きせず global.css のクラスに乗せる
    expect(els[0].className).toBe('pwa-update-overlay')
    expect((els[0] as HTMLElement).getAttribute('style')).toBeNull()
    hideUpdateOverlay()
    expect(document.querySelectorAll('#pwa-update-overlay')).toHaveLength(0)
  })
})

describe('watchServiceWorkerUpdate', () => {
  function setup(
    hasController: boolean,
    waiting: ServiceWorker | null = null,
    hadControllerAtStart?: boolean
  ) {
    const container = new EventTarget() as EventTarget & { controller: unknown }
    container.controller = hasController ? {} : null
    const registration = Object.assign(new EventTarget(), {
      waiting,
      installing: null,
      update: vi.fn().mockResolvedValue(undefined),
    })
    const flow = { trigger: vi.fn(), dispose: vi.fn() }
    const stop = watchServiceWorkerUpdate(
      registration as unknown as ServiceWorkerRegistration,
      flow,
      container as unknown as ServiceWorkerContainer,
      hadControllerAtStart ?? hasController
    )
    return { container, registration, flow, stop }
  }

  it('起動時に update() を呼ぶ', () => {
    const { registration } = setup(true)
    expect(registration.update).toHaveBeenCalledTimes(1)
  })

  it('元から controller があれば controllerchange で更新フローを起動する', () => {
    const { container, flow } = setup(true)
    container.dispatchEvent(new Event('controllerchange'))
    expect(flow.trigger).toHaveBeenCalledTimes(1)
  })

  it('初回 install（controller なし）の controllerchange では reload しない。その後の更新は拾う', () => {
    const { container, flow } = setup(false)
    container.dispatchEvent(new Event('controllerchange'))
    expect(flow.trigger).not.toHaveBeenCalled()
    container.dispatchEvent(new Event('controllerchange'))
    expect(flow.trigger).toHaveBeenCalledTimes(1)
  })

  it('既に waiting な SW があれば起動し、activate で SKIP_WAITING を送る', () => {
    const worker = { postMessage: vi.fn() }
    const { flow } = setup(true, worker as unknown as ServiceWorker)
    expect(flow.trigger).toHaveBeenCalledTimes(1)
    flow.trigger.mock.calls[0][0]()
    expect(worker.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' })
  })

  it('controller が無いときの waiting は無視する', () => {
    const { flow } = setup(false, { postMessage: vi.fn() } as unknown as ServiceWorker)
    expect(flow.trigger).not.toHaveBeenCalled()
  })

  it('register() 前に読んだ controller の有無を使う（登録後に controller があっても、初回なら reload しない）', () => {
    const { container, flow } = setup(true, null, false)
    container.dispatchEvent(new Event('controllerchange'))
    expect(flow.trigger).not.toHaveBeenCalled()
  })

  it('1 時間ごと・visible 復帰時に update() を呼ぶ。hidden では呼ばない。解除で止まる', () => {
    vi.useFakeTimers()
    const { registration, stop } = setup(true)
    expect(registration.update).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(UPDATE_CHECK_INTERVAL_MS)
    expect(registration.update).toHaveBeenCalledTimes(2)
    const vis = vi.spyOn(document, 'visibilityState', 'get')
    vis.mockReturnValue('hidden')
    document.dispatchEvent(new Event('visibilitychange'))
    expect(registration.update).toHaveBeenCalledTimes(2)
    vis.mockReturnValue('visible')
    document.dispatchEvent(new Event('visibilitychange'))
    expect(registration.update).toHaveBeenCalledTimes(3)
    stop()
    vi.advanceTimersByTime(UPDATE_CHECK_INTERVAL_MS * 2)
    document.dispatchEvent(new Event('visibilitychange'))
    expect(registration.update).toHaveBeenCalledTimes(3)
    vi.useRealTimers()
  })

  it('解除後は controllerchange に反応しない', () => {
    const { container, flow, stop } = setup(true)
    stop()
    container.dispatchEvent(new Event('controllerchange'))
    expect(flow.trigger).not.toHaveBeenCalled()
  })
})
