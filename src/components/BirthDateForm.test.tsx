import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import BirthDateForm from './BirthDateForm'

// 「今年」は実行時に固定する: 2026年として検証する
const CURRENT_YEAR = 2026

function renderForm(onSubmit = vi.fn()) {
  const utils = render(<BirthDateForm onSubmit={onSubmit} />)
  const input = (id: string) => {
    const el = utils.container.querySelector<HTMLInputElement>(`#${id}`)
    if (!el) throw new Error(`input #${id} が見つからない`)
    return el
  }
  const submitButton = () => {
    const el = utils.container.querySelector<HTMLButtonElement>('button[type="submit"]')
    if (!el) throw new Error('送信ボタンが見つからない')
    return el
  }
  const set = (id: string, value: string) => fireEvent.change(input(id), { target: { value } })
  return { ...utils, input, submitButton, set, onSubmit }
}

function fillValid(set: (id: string, value: string) => void) {
  set('year', '1990')
  set('month', '6')
  set('day', '15')
}

describe('BirthDateForm', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(CURRENT_YEAR, 5, 15, 12, 0, 0))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('F-01: 全項目が範囲内なら送信でき、BirthData が整数で渡る（時は初期値12）', () => {
    const { container, set, submitButton, onSubmit } = renderForm()
    fillValid(set)
    expect(submitButton().disabled).toBe(false)

    const form = container.querySelector('form')
    fireEvent.submit(form as HTMLFormElement)

    expect(onSubmit).toHaveBeenCalledTimes(1)
    const data = onSubmit.mock.calls[0][0]
    expect(data).toEqual({ year: 1990, month: 6, day: 15, hour: 12 })
    Object.values(data).forEach((v) => expect(Number.isInteger(v)).toBe(true))
  })

  it('F-02: year の境界（1899は不可、1900と今年は可、今年+1は不可）', () => {
    const cases: { year: string; valid: boolean }[] = [
      { year: '1899', valid: false },
      { year: '1900', valid: true },
      { year: String(CURRENT_YEAR), valid: true },
      { year: String(CURRENT_YEAR + 1), valid: false },
    ]
    for (const { year, valid } of cases) {
      const { set, submitButton } = renderForm()
      fillValid(set)
      set('year', year)
      expect(submitButton().disabled, `year=${year}`).toBe(!valid)
      cleanup()
    }
  })

  it('F-03: month の境界（0と13は不可、1と12は可）', () => {
    const cases: { month: string; valid: boolean }[] = [
      { month: '0', valid: false },
      { month: '1', valid: true },
      { month: '12', valid: true },
      { month: '13', valid: false },
    ]
    for (const { month, valid } of cases) {
      const { set, submitButton } = renderForm()
      fillValid(set)
      set('month', month)
      expect(submitButton().disabled, `month=${month}`).toBe(!valid)
      cleanup()
    }
  })

  it('F-04: day の境界（0と32は不可、1と31は可）', () => {
    const cases: { day: string; valid: boolean }[] = [
      { day: '0', valid: false },
      { day: '1', valid: true },
      { day: '31', valid: true },
      { day: '32', valid: false },
    ]
    for (const { day, valid } of cases) {
      const { set, submitButton } = renderForm()
      fillValid(set)
      set('day', day)
      expect(submitButton().disabled, `day=${day}`).toBe(!valid)
      cleanup()
    }
  })
})
