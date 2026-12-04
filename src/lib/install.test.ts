import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  getInstallGuide,
  getInstallState,
  initInstallCapture,
  promptInstall,
  type BeforeInstallPromptEvent,
} from './install'

function makeBipEvent(outcome: 'accepted' | 'dismissed' = 'accepted'): BeforeInstallPromptEvent {
  const event = new Event('beforeinstallprompt')
  Object.assign(event, {
    prompt: vi.fn().mockResolvedValue(undefined),
    userChoice: Promise.resolve({ outcome }),
  })
  return event as BeforeInstallPromptEvent
}

function setNavigatorProp(key: string, value: unknown) {
  Object.defineProperty(window.navigator, key, { value, configurable: true })
}

const disposers: Array<() => void> = []
function init() {
  const dispose = initInstallCapture()
  disposers.push(dispose)
  return dispose
}

afterEach(() => {
  while (disposers.length) disposers.pop()!()
  window.__stewInstallPromptEvent = null
  // jsdom の navigator に入れた上書きを戻す
  setNavigatorProp('userAgent', window.navigator.userAgent)
  delete (window as { matchMedia?: unknown }).matchMedia
})

describe('getInstallState', () => {
  it('初期状態は manual（手順案内）', () => {
    expect(getInstallState()).toBe('manual')
  })

  it('head のインラインスクリプトが預けたイベントを引き取ると prompt', () => {
    window.__stewInstallPromptEvent = makeBipEvent()
    init()
    expect(getInstallState()).toBe('prompt')
  })

  it('後から届いた beforeinstallprompt でも prompt になり、ブラウザ独自の案内は抑える', () => {
    init()
    const event = makeBipEvent()
    const preventDefault = vi.spyOn(event, 'preventDefault')
    window.dispatchEvent(event)
    expect(preventDefault).toHaveBeenCalled()
    expect(getInstallState()).toBe('prompt')
  })

  it('appinstalled が届いたら installed', () => {
    init()
    window.dispatchEvent(new Event('appinstalled'))
    expect(getInstallState()).toBe('installed')
  })

  it('インストールした版で開いている（display-mode: standalone）なら installed', () => {
    window.matchMedia = ((query: string) => ({
      matches: query === '(display-mode: standalone)',
    })) as typeof window.matchMedia
    expect(getInstallState()).toBe('installed')
  })

  it('iOS の navigator.standalone が true なら installed', () => {
    setNavigatorProp('standalone', true)
    expect(getInstallState()).toBe('installed')
    setNavigatorProp('standalone', false)
  })
})

describe('promptInstall', () => {
  it('承諾されたら appinstalled が届くまで waiting（手順を出さない）', async () => {
    window.__stewInstallPromptEvent = makeBipEvent('accepted')
    init()
    await promptInstall()
    expect(getInstallState()).toBe('waiting')
    window.dispatchEvent(new Event('appinstalled'))
    expect(getInstallState()).toBe('installed')
  })

  it('断られたら manual に戻る', async () => {
    window.__stewInstallPromptEvent = makeBipEvent('dismissed')
    init()
    await promptInstall()
    expect(getInstallState()).toBe('manual')
  })

  it('預かったイベントが無ければ何もしない', async () => {
    init()
    await promptInstall()
    expect(getInstallState()).toBe('manual')
  })

  it('イベントは 1 回しか使えない（2 回目の promptInstall では prompt() を呼ばない）', async () => {
    const event = makeBipEvent('dismissed')
    window.__stewInstallPromptEvent = event
    init()
    await promptInstall()
    await promptInstall()
    expect(event.prompt).toHaveBeenCalledTimes(1)
  })
})

describe('getInstalledRelatedApps による既インストール検知（S-3）', () => {
  afterEach(() => {
    delete (window.navigator as { getInstalledRelatedApps?: unknown }).getInstalledRelatedApps
  })

  it('webapp がインストール済みと返れば、通常タブでも installed になる', async () => {
    setNavigatorProp(
      'getInstalledRelatedApps',
      vi.fn().mockResolvedValue([{ platform: 'webapp', url: 'https://stew.llll-ll.com/' }])
    )
    init()
    // 同期の初期状態は従来どおり manual（非同期の結果で installed に寄る）
    expect(getInstallState()).toBe('manual')
    await vi.waitFor(() => {
      expect(getInstallState()).toBe('installed')
    })
  })

  it('webapp 以外の関連アプリだけでは installed にしない', async () => {
    setNavigatorProp(
      'getInstalledRelatedApps',
      vi.fn().mockResolvedValue([{ platform: 'play' }, { platform: 'windows' }])
    )
    init()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(getInstallState()).toBe('manual')
  })

  it('API が無い環境では従来どおり（manual のまま）', async () => {
    expect(
      (window.navigator as { getInstalledRelatedApps?: unknown }).getInstalledRelatedApps
    ).toBeUndefined()
    init()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(getInstallState()).toBe('manual')
  })

  it('API が reject しても従来どおり（manual のまま、例外にしない）', async () => {
    setNavigatorProp(
      'getInstalledRelatedApps',
      vi.fn().mockRejectedValue(new Error('not allowed'))
    )
    init()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(getInstallState()).toBe('manual')
  })
})

describe('getInstallGuide', () => {
  it('iPhone は ios', () => {
    setNavigatorProp(
      'userAgent',
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
    )
    expect(getInstallGuide()).toBe('ios')
  })

  it('Mac を名乗る iPadOS（タッチ点数あり）は ios', () => {
    setNavigatorProp(
      'userAgent',
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15'
    )
    setNavigatorProp('platform', 'MacIntel')
    setNavigatorProp('maxTouchPoints', 5)
    expect(getInstallGuide()).toBe('ios')
    setNavigatorProp('maxTouchPoints', 0)
  })

  it('Mac の Safari は macSafari', () => {
    setNavigatorProp(
      'userAgent',
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15'
    )
    setNavigatorProp('platform', 'MacIntel')
    setNavigatorProp('maxTouchPoints', 0)
    expect(getInstallGuide()).toBe('macSafari')
  })

  it('デスクトップ Firefox は desktopFirefox、Android Chrome は browser', () => {
    setNavigatorProp(
      'userAgent',
      'Mozilla/5.0 (X11; Linux x86_64; rv:128.0) Gecko/20100101 Firefox/128.0'
    )
    expect(getInstallGuide()).toBe('desktopFirefox')
    setNavigatorProp(
      'userAgent',
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36'
    )
    expect(getInstallGuide()).toBe('browser')
  })
})
