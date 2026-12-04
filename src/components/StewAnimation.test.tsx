import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import StewAnimation, {
  CHIP_ADD_LIMIT_MS,
  MAX_CHIPS,
  appendChip,
  litNodesForProgress,
} from './StewAnimation'

type ChipLike = Parameters<typeof appendChip>[0][number]

function chip(id: number): ChipLike {
  return { id, char: '星', x: 0, rot: 0 }
}

describe('StewAnimation のフェーズ遷移（フェイクタイマー）', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('A-01: 2,999ms までは falling、3,000ms で cooking に切り替わる', () => {
    const { container } = render(<StewAnimation onComplete={() => {}} />)
    // falling の目印: 着水の波紋があり、泡が無い
    expect(container.querySelectorAll('.ripple-ring').length).toBeGreaterThan(0)
    expect(container.querySelectorAll('.bubble')).toHaveLength(0)

    act(() => {
      vi.advanceTimersByTime(2999)
    })
    expect(container.querySelectorAll('.bubble')).toHaveLength(0)
    expect(container.textContent).toContain('入れています')

    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(container.querySelectorAll('.bubble').length).toBeGreaterThan(0)
    expect(container.textContent).toContain('んでいます')

    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(container.textContent).not.toContain('できあがりです')
  })

  it('A-02: 4,999ms までは cooking、5,000ms で complete に切り替わる', () => {
    const { container } = render(<StewAnimation onComplete={() => {}} />)

    act(() => {
      vi.advanceTimersByTime(4999)
    })
    expect(container.textContent).not.toContain('できあがりです')

    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(container.textContent).toContain('できあがりです')

    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(container.textContent).toContain('できあがりです')
  })

  it('A-03: 6,000ms 経過で onComplete がちょうど1回だけ呼ばれる', () => {
    const onComplete = vi.fn()
    render(<StewAnimation onComplete={onComplete} />)

    act(() => {
      vi.advanceTimersByTime(5999)
    })
    expect(onComplete).not.toHaveBeenCalled()

    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(onComplete).toHaveBeenCalledTimes(1)

    act(() => {
      vi.advanceTimersByTime(10000)
    })
    expect(onComplete).toHaveBeenCalledTimes(1)
  })

  it('A-04: 6,000ms 前にアンマウントすると onComplete は呼ばれず、タイマーが残らない', () => {
    const onComplete = vi.fn()
    const { unmount } = render(<StewAnimation onComplete={onComplete} />)

    act(() => {
      vi.advanceTimersByTime(3000)
    })
    unmount()
    expect(vi.getTimerCount()).toBe(0)

    act(() => {
      vi.advanceTimersByTime(10000)
    })
    expect(onComplete).not.toHaveBeenCalled()
  })

  it('A-06: 具材チップは 2,700ms までの分だけ追加され、それ以降は増えない', () => {
    const { container } = render(<StewAnimation onComplete={() => {}} />)
    const chipCount = () => container.querySelectorAll('.chip-fall').length

    // チップ追加は 300ms 間隔。2,700ms 時点で 9件（300,600,...,2700）
    act(() => {
      vi.advanceTimersByTime(2700)
    })
    expect(chipCount()).toBe(9)

    // falling が終わる直前（2,999ms）でも増えていない
    act(() => {
      vi.advanceTimersByTime(299)
    })
    expect(chipCount()).toBe(9)
  })
})

describe('litNodesForProgress（星座プログレスの点灯数）', () => {
  it('A-05: progress の閾値（8 / 38 / 62 / 88）で点灯ノード数が 1→5 に増える', () => {
    expect(litNodesForProgress(0)).toBe(1)
    expect(litNodesForProgress(7.9)).toBe(1)
    expect(litNodesForProgress(8)).toBe(2)
    expect(litNodesForProgress(37.9)).toBe(2)
    expect(litNodesForProgress(38)).toBe(3)
    expect(litNodesForProgress(61.9)).toBe(3)
    expect(litNodesForProgress(62)).toBe(4)
    expect(litNodesForProgress(87.9)).toBe(4)
    expect(litNodesForProgress(88)).toBe(5)
    expect(litNodesForProgress(100)).toBe(5)
  })
})

describe('appendChip（具材チップの保持）', () => {
  it('A-06(保持上限): チップの保持は最大12件で、超える分は古いものから落ちる', () => {
    expect(CHIP_ADD_LIMIT_MS).toBe(2700)
    expect(MAX_CHIPS).toBe(12)

    const full = Array.from({ length: 12 }, (_, i) => chip(i))
    const appended = appendChip(full, chip(99))
    expect(appended).toHaveLength(12)
    expect(appended[0].id).toBe(1)
    expect(appended[appended.length - 1].id).toBe(99)

    expect(appendChip([], chip(1))).toHaveLength(1)
    expect(appendChip([chip(1)], chip(2)).map((c) => c.id)).toEqual([1, 2])
  })
})
