import { describe, expect, it, vi } from 'vitest'
import type { FiveElement } from '@/lib/shichuu-suimei'
import { computeRadarScale, handleRadarChartClick } from './ElementRadarChart'

function counts(partial: Partial<Record<FiveElement, number>>): Record<FiveElement, number> {
  return { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0, ...partial }
}

describe('computeRadarScale（レーダーの相対スケール）', () => {
  it('R-01: 通常分布では目盛の上限が最大カウントになり、目盛は 0 から上限までの整数列になる', () => {
    const { maxCount, radiusTicks } = computeRadarScale(counts({ 木: 3, 火: 1, 金: 2 }))
    expect(maxCount).toBe(3)
    expect(radiusTicks).toEqual([0, 1, 2, 3])
  })

  it('R-02: 全カウント0では maxCount が 1 に補正され、目盛が [0, 1] になる', () => {
    const { maxCount, radiusTicks } = computeRadarScale(counts({}))
    expect(maxCount).toBe(1)
    expect(radiusTicks).toEqual([0, 1])
  })

  it('R-03: 最大カウント1では目盛が [0, 1] になる', () => {
    const { maxCount, radiusTicks } = computeRadarScale(counts({ 木: 1 }))
    expect(maxCount).toBe(1)
    expect(radiusTicks).toEqual([0, 1])
  })

  it('R-04: 同点最大が複数あっても上限はその同点値になる', () => {
    const { maxCount, radiusTicks } = computeRadarScale(counts({ 木: 2, 火: 2, 土: 1 }))
    expect(maxCount).toBe(2)
    expect(radiusTicks).toEqual([0, 1, 2])
  })

  it('R-05: chartData は5頂点すべてに実数カウントと fullMark（= maxCount）を持つ', () => {
    const input = counts({ 木: 3, 火: 1, 土: 0, 金: 2, 水: 0 })
    const { chartData } = computeRadarScale(input)
    expect(chartData).toHaveLength(5)
    expect(chartData.map((d) => d.element)).toEqual(['木', '火', '土', '金', '水'])
    chartData.forEach((d) => {
      expect(d.count).toBe(input[d.element])
      expect(d.fullMark).toBe(3)
    })
  })

  it('R-06: 最大カウント8のとき上限が 8 になり、目盛は 0..8 の9点になる', () => {
    const { maxCount, radiusTicks } = computeRadarScale(counts({ 水: 8 }))
    expect(maxCount).toBe(8)
    expect(radiusTicks).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8])
  })
})

describe('handleRadarChartClick（レーダーのクリック通知）', () => {
  it('R-09: activePayload があるクリックでは該当する五行が通知される', () => {
    const onElementClick = vi.fn()
    handleRadarChartClick({ activePayload: [{ payload: { element: '火' } }] }, onElementClick)
    expect(onElementClick).toHaveBeenCalledTimes(1)
    expect(onElementClick).toHaveBeenCalledWith('火')

    // activePayload が無ければ data.element 側を使う
    const fallback = vi.fn()
    handleRadarChartClick({ element: '水' }, fallback)
    expect(fallback).toHaveBeenCalledWith('水')
  })

  it('N-2: activePayload に element が無い場合は data.element へフォールバックする', () => {
    const onElementClick = vi.fn()
    // recharts のクリックデータ: activePayload[0].payload は元の頂点データだが、
    // ここでは element を欠いた形で渡る混合ケースを固定する
    handleRadarChartClick(
      {
        activePayload: [
          { name: 'count', value: 3, dataKey: 'count', payload: { count: 3, fullMark: 3 } },
        ],
        element: '金',
      },
      onElementClick
    )
    expect(onElementClick).toHaveBeenCalledTimes(1)
    expect(onElementClick).toHaveBeenCalledWith('金')
  })

  it('R-10: payload のないクリックでは何も起きず、例外も出ない', () => {
    const onElementClick = vi.fn()
    expect(() => handleRadarChartClick(null, onElementClick)).not.toThrow()
    expect(() => handleRadarChartClick(undefined, onElementClick)).not.toThrow()
    expect(() => handleRadarChartClick({}, onElementClick)).not.toThrow()
    expect(() => handleRadarChartClick({ activePayload: [] }, onElementClick)).not.toThrow()
    expect(onElementClick).not.toHaveBeenCalled()
  })

  it('R-11: onElementClick 未設定でクリックしても例外が出ない', () => {
    expect(() =>
      handleRadarChartClick({ activePayload: [{ payload: { element: '木' } }] }, undefined)
    ).not.toThrow()
    expect(() => handleRadarChartClick({ element: '金' })).not.toThrow()
  })
})
