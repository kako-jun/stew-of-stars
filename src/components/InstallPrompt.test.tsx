import { fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import InstallPrompt, {
  INSTALL_DISMISS_STORAGE_KEY,
  INSTALL_DISMISS_SUPPRESS_MS,
  isInstallDismissed,
} from './InstallPrompt'
import { initInstallCapture, type BeforeInstallPromptEvent } from '../lib/install'

function makeBipEvent(outcome: 'accepted' | 'dismissed' = 'accepted'): BeforeInstallPromptEvent {
  const event = new Event('beforeinstallprompt')
  Object.assign(event, {
    prompt: vi.fn().mockResolvedValue(undefined),
    userChoice: Promise.resolve({ outcome }),
  })
  return event as BeforeInstallPromptEvent
}

describe('isInstallDismissed', () => {
  it('記録なし・期間経過後は false、期間内は true、未来時刻は false', () => {
    expect(isInstallDismissed(null, 1000)).toBe(false)
    expect(isInstallDismissed(1000, 1000 + INSTALL_DISMISS_SUPPRESS_MS - 1)).toBe(true)
    expect(isInstallDismissed(1000, 1000 + INSTALL_DISMISS_SUPPRESS_MS)).toBe(false)
    expect(isInstallDismissed(5000, 1000)).toBe(false)
  })
})

describe('InstallPrompt', () => {
  let disposeCapture: (() => void) | null = null

  beforeEach(() => {
    window.localStorage.clear()
    window.__stewInstallPromptEvent = null
  })

  afterEach(() => {
    disposeCapture?.()
    disposeCapture = null
    window.__stewInstallPromptEvent = null
  })

  it('manual 状態では手順を畳んで出し、開くと手順が見える', () => {
    const { container } = render(<InstallPrompt />)
    expect(container.textContent).toContain('ホーム画面への追加は、ブラウザのメニューから行えます')
    expect(container.textContent).not.toContain('ブラウザのメニューを開きます')
    const toggle = [...container.querySelectorAll('button')].find(
      (b) => b.textContent === '追加のしかた'
    )
    expect(toggle).toBeTruthy()
    fireEvent.click(toggle!)
    // jsdom の UA はどのプラットフォームにも当たらないので browser の手順
    expect(container.textContent).toContain('ブラウザのメニューを開きます')
  })

  it('prompt 状態では「ホーム画面に追加」ボタンが端末の確認画面を出す', async () => {
    const event = makeBipEvent('dismissed')
    window.__stewInstallPromptEvent = event
    disposeCapture = initInstallCapture()
    const { container } = render(<InstallPrompt />)
    const button = [...container.querySelectorAll('button')].find(
      (b) => b.textContent === 'ホーム画面に追加'
    )
    expect(button).toBeTruthy()
    fireEvent.click(button!)
    expect(event.prompt).toHaveBeenCalledTimes(1)
  })

  it('「あとで」で閉じると消え、記録が localStorage に残る', () => {
    const { container } = render(<InstallPrompt />)
    const dismiss = [...container.querySelectorAll('button')].find(
      (b) => b.textContent === 'あとで'
    )
    expect(dismiss).toBeTruthy()
    fireEvent.click(dismiss!)
    expect(container.querySelector('section')).toBeNull()
    const raw = window.localStorage.getItem(INSTALL_DISMISS_STORAGE_KEY)
    expect(raw).not.toBeNull()
    expect(Number.isFinite(Number(raw))).toBe(true)
  })

  it('閉じた記録が抑制期間内なら最初から出さない', () => {
    window.localStorage.setItem(INSTALL_DISMISS_STORAGE_KEY, String(Date.now()))
    const { container } = render(<InstallPrompt />)
    expect(container.querySelector('section')).toBeNull()
  })

  it('閉じた記録が抑制期間を過ぎていれば再び出す', () => {
    window.localStorage.setItem(
      INSTALL_DISMISS_STORAGE_KEY,
      String(Date.now() - INSTALL_DISMISS_SUPPRESS_MS - 1)
    )
    const { container } = render(<InstallPrompt />)
    expect(container.querySelector('section')).not.toBeNull()
  })

  it('インストール済み（appinstalled 後）は何も出さない', () => {
    disposeCapture = initInstallCapture()
    window.dispatchEvent(new Event('appinstalled'))
    const { container } = render(<InstallPrompt />)
    expect(container.querySelector('section')).toBeNull()
  })
})
