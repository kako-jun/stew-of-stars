import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fetchVisitCount, showVisitCounter, VISIT_COUNTER_URL } from './visit-counter'

const res = (body: string, ok = true) => ({ ok, text: async () => body }) as Response

describe('fetchVisitCount', () => {
  it('成功時は桁区切りの文字列を返し、no-store で increment を呼ぶ', async () => {
    const f = vi.fn().mockResolvedValue(res('1234567\n'))
    expect(await fetchVisitCount(f)).toBe((1234567).toLocaleString())
    expect(f).toHaveBeenCalledWith(VISIT_COUNTER_URL, { cache: 'no-store' })
    expect(VISIT_COUNTER_URL).toContain('action=increment&id=stew-afbebb5a&format=text')
  })

  it('非数字なら null', async () => {
    expect(await fetchVisitCount(vi.fn().mockResolvedValue(res('<html>error</html>')))).toBeNull()
    expect(await fetchVisitCount(vi.fn().mockResolvedValue(res('')))).toBeNull()
  })

  it('ok でなければ null', async () => {
    expect(await fetchVisitCount(vi.fn().mockResolvedValue(res('12', false)))).toBeNull()
  })

  it('ネットワーク失敗なら null', async () => {
    expect(await fetchVisitCount(vi.fn().mockRejectedValue(new TypeError('x')))).toBeNull()
  })
})

describe('showVisitCounter', () => {
  beforeEach(() => {
    document.body.innerHTML =
      '<span id="visit-counter" hidden><span id="visit-count"></span> views</span>'
  })

  it('成功時は表示する', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(res('42')))
    await showVisitCounter()
    expect(document.getElementById('visit-counter')!.hidden).toBe(false)
    expect(document.getElementById('visit-count')!.textContent).toBe('42')
    vi.unstubAllGlobals()
  })

  it('失敗時は hidden のまま', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    await showVisitCounter()
    expect(document.getElementById('visit-counter')!.hidden).toBe(true)
    expect(document.getElementById('visit-count')!.textContent).toBe('')
    vi.unstubAllGlobals()
  })
})
