import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { BirthData, FourPillars } from '@/lib/shichuu-suimei'
import ResultDisplay, {
  countElements,
  elementBarWidthPercent,
  formatLetterDate,
  splitAdviceParagraphs,
} from './ResultDisplay'

const birthData: BirthData = { year: 1990, month: 1, day: 1, hour: 12 }

// 年 甲子(木/水)・月 丙午(火/火)・日 戊辰(土/土)・時 庚酉(金/金)
const fourPillars: FourPillars = {
  year: { stem: '甲', branch: '子' },
  month: { stem: '丙', branch: '午' },
  day: { stem: '戊', branch: '辰' },
  hour: { stem: '庚', branch: '酉' },
}

describe('formatLetterDate（手紙の日付）', () => {
  it('D-02: 「星屑工房より」の手紙に使う日付が「YYYY年 M月 D日」形式になる', () => {
    expect(formatLetterDate(new Date(2026, 0, 5))).toBe('2026年 1月 5日')
    expect(formatLetterDate(new Date(2026, 11, 24))).toBe('2026年 12月 24日')
  })

  it('D-03: 月末・年末の翌日でも日付が正しく繰り上がる', () => {
    expect(formatLetterDate(new Date(2026, 0, 31))).toBe('2026年 1月 31日')
    expect(formatLetterDate(new Date(2026, 1, 1))).toBe('2026年 2月 1日')
    expect(formatLetterDate(new Date(2025, 11, 31))).toBe('2025年 12月 31日')
    expect(formatLetterDate(new Date(2026, 0, 1))).toBe('2026年 1月 1日')
  })
})

describe('splitAdviceParagraphs（アドバイスの段落分割）', () => {
  it('D-04: 空行（改行1つ）では分割されず、改行2つ以上で分割される', () => {
    expect(splitAdviceParagraphs('一行目\n二行目')).toEqual(['一行目\n二行目'])
    expect(splitAdviceParagraphs('一段落目\n\n二段落目')).toEqual(['一段落目', '二段落目'])
    expect(splitAdviceParagraphs('一段落目\n\n\n\n二段落目')).toEqual(['一段落目', '二段落目'])
  })

  it('D-05: 空段落・空白のみの段落は除去される', () => {
    expect(splitAdviceParagraphs('\n\n 一段落目 \n\n   \n\n\n\n二段落目\n\n')).toEqual([
      ' 一段落目 ',
      '二段落目',
    ])
    expect(splitAdviceParagraphs('')).toEqual([])
    expect(splitAdviceParagraphs('   ')).toEqual([])
  })
})

describe('countElements（五行カウント）', () => {
  it('D-06: 四柱から数えた五行カウントの合計は必ず 8 になる', () => {
    const result = countElements(fourPillars)
    expect(result).toEqual({ 木: 1, 火: 2, 土: 2, 金: 2, 水: 1 })
    expect(Object.values(result).reduce((a, b) => a + b, 0)).toBe(8)

    const allSame = countElements({
      year: { stem: '甲', branch: '子' },
      month: { stem: '甲', branch: '子' },
      day: { stem: '甲', branch: '子' },
      hour: { stem: '甲', branch: '子' },
    })
    expect(allSame).toEqual({ 木: 4, 火: 0, 土: 0, 金: 0, 水: 4 })
    expect(Object.values(allSame).reduce((a, b) => a + b, 0)).toBe(8)
  })
})

describe('elementBarWidthPercent（分布バーの幅）', () => {
  it('R-07: バー幅は count/8 の絶対幅で、レーダーの相対スケールに影響されない', () => {
    expect(elementBarWidthPercent(0)).toBe(0)
    expect(elementBarWidthPercent(3)).toBe(37.5)
    expect(elementBarWidthPercent(4)).toBe(50)
    expect(elementBarWidthPercent(8)).toBe(100)
  })
})

describe('ResultDisplay の描画', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 3, 9, 12, 0, 0))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('D-02(描画): 手紙の日付欄に今日の日付が手紙形式で表示される', () => {
    render(<ResultDisplay birthData={birthData} fourPillars={fourPillars} onReset={() => {}} />)
    expect(screen.getByText('2026年 4月 9日')).toBeDefined()
    expect(screen.getByText('星屑工房より')).toBeDefined()
  })

  it('D-07: 五行バーをクリックするとモーダルが開き、閉じると表示が消える', () => {
    const { container } = render(
      <ResultDisplay birthData={birthData} fourPillars={fourPillars} onReset={() => {}} />
    )
    expect(screen.queryByRole('dialog')).toBeNull()

    const woodButton = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('WOOD')
    )
    expect(woodButton).toBeDefined()
    fireEvent.click(woodButton as HTMLButtonElement)

    const dialog = screen.getByRole('dialog')
    expect(dialog.getAttribute('aria-label')).toContain('木')

    // モーダル内の「閉じる」はアイコンボタンとテキストボタンの2つあるため、先頭を使う
    const closeButtons = within(dialog).getAllByRole('button', { name: '閉じる' })
    fireEvent.click(closeButtons[0])
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('D-08: マウント後 250ms で分布バーが 0% から本来の幅に切り替わる', () => {
    const { container } = render(
      <ResultDisplay birthData={birthData} fourPillars={fourPillars} onReset={() => {}} />
    )
    const bars = () => Array.from(container.querySelectorAll<HTMLElement>('.bar-grow'))
    expect(bars()).toHaveLength(5)
    bars().forEach((bar) => expect(bar.style.width).toBe('0%'))

    act(() => {
      vi.advanceTimersByTime(249)
    })
    bars().forEach((bar) => expect(bar.style.width).toBe('0%'))

    act(() => {
      vi.advanceTimersByTime(1)
    })
    // 木=1こ → 12.5%、火=2こ → 25%（FIVE_ELEMENTS の並び順）
    expect(bars()[0].style.width).toBe('12.5%')
    expect(bars()[1].style.width).toBe('25%')
  })
})
