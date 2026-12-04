import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { FourPillars } from '@/lib/shichuu-suimei'
import { ELEMENT_THEME } from './icons'
import StarChart, {
  BRANCH_ANGLE,
  MIN_SEPARATION,
  RADIUS_CANDIDATES,
  placeStars,
  polar,
  selectRadiusCandidate,
} from './StarChart'

// 年=子(北)・月=卯(東)・日=午(南)・時=酉(西) と、地支が全て異なる四柱
const distinctPillars: FourPillars = {
  year: { stem: '甲', branch: '子' },
  month: { stem: '丙', branch: '卯' },
  day: { stem: '戊', branch: '午' },
  hour: { stem: '庚', branch: '酉' },
}

describe('StarChart 配置の定数', () => {
  it('方位角は 子=北0°・卯=東90°・午=南180°・酉=西270° で、半径候補と打ち切り距離が仕様通り', () => {
    expect(BRANCH_ANGLE['子']).toBe(0)
    expect(BRANCH_ANGLE['卯']).toBe(90)
    expect(BRANCH_ANGLE['午']).toBe(180)
    expect(BRANCH_ANGLE['酉']).toBe(270)
    expect(RADIUS_CANDIDATES).toEqual([238, 208, 178, 150])
    expect(MIN_SEPARATION).toBe(98)
  })
})

describe('placeStars（星の配置）', () => {
  it('S-01: 地支が全て異なる四柱では、4星が各方位角（北・東・南・西）の座標に置かれる', () => {
    const placed = placeStars([
      BRANCH_ANGLE['子'],
      BRANCH_ANGLE['卯'],
      BRANCH_ANGLE['午'],
      BRANCH_ANGLE['酉'],
    ])
    // 中心 (320, 320)、半径 238 の四方位
    const expected = [
      { x: 320, y: 82 },
      { x: 558, y: 320 },
      { x: 320, y: 558 },
      { x: 82, y: 320 },
    ]
    placed.forEach((star, i) => {
      expect(star.x).toBeCloseTo(expected[i].x)
      expect(star.y).toBeCloseTo(expected[i].y)
    })
  })

  it('S-02: 1個目の星は常時いちばん外側の半径238に置かれる', () => {
    expect(placeStars([200])[0].radius).toBe(238)
    expect(placeStars([0, 90, 180, 270])[0].radius).toBe(238)
  })

  it('S-03: 方位差30°の2星目は半径238のまま打ち切られる（minDist 123.2 ≥ 98）', () => {
    const placed = placeStars([0, 30])
    expect(placed[1].radius).toBe(238)
    expect(placed[1].minDist).toBeCloseTo(123.2, 1)
  })

  it('S-04: 同じ地支が2つある場合、2個目は半径150まで内側に寄る（minDist 88）', () => {
    const placed = placeStars([0, 0])
    expect(placed[1].radius).toBe(150)
    expect(placed[1].minDist).toBe(88)
  })

  // 特性テスト: 同じ地支が3つ以上ある命式では、候補を使い切っても
  // メダル直径76を下回る最小距離しか確保できない「既知の制限」を固定する。
  it('S-05同じ地支×3では3個目が半径208・最小距離30になり、メダル同士が近接する', () => {
    const placed = placeStars([0, 0, 0])
    expect(placed[2].radius).toBe(208)
    expect(placed[2].minDist).toBe(30)
    expect(placed[2].minDist).toBeLessThan(76)
  })

  // 特性テスト: S-05 と同じ既知の制限（4つ同地支では最小距離28まで縮む）。
  it('S-06同じ地支×4では4個目が半径178・最小距離28になる', () => {
    const placed = placeStars([0, 0, 0, 0])
    expect(placed[3].radius).toBe(178)
    expect(placed[3].minDist).toBe(28)
  })

  it('S-10: 結線の点列は 年→月→日→時 の順序通り（placeStars の返却順と描画の polyline が一致）', () => {
    const angles = [BRANCH_ANGLE['子'], BRANCH_ANGLE['卯'], BRANCH_ANGLE['午'], BRANCH_ANGLE['酉']]
    const placed = placeStars(angles)
    // 返却順が入力順（年→月→日→時）のままであること
    placed.forEach((star, i) => {
      const pos = polar(star.radius, angles[i])
      expect(star.x).toBeCloseTo(pos.x)
      expect(star.y).toBeCloseTo(pos.y)
    })

    const { container } = render(<StarChart fourPillars={distinctPillars} />)
    const polyline = container.querySelector('polyline')
    const points = (polyline?.getAttribute('points') ?? '')
      .trim()
      .split(/\s+/)
      .map((pair) => pair.split(',').map(Number))
    expect(points).toHaveLength(4)
    points.forEach(([x, y], i) => {
      expect(x).toBeCloseTo(placed[i].x)
      expect(y).toBeCloseTo(placed[i].y)
    })
  })
})

describe('selectRadiusCandidate（半径候補の選択）', () => {
  it('S-07: minDist が同点タイでは、先に評価した外側の半径が保持される', () => {
    const chosen = selectRadiusCandidate([
      { radius: 238, minDist: 50 },
      { radius: 208, minDist: 50 },
      { radius: 178, minDist: 50 },
      { radius: 150, minDist: 50 },
    ])
    expect(chosen.radius).toBe(238)

    const chosenLater = selectRadiusCandidate([
      { radius: 238, minDist: 40 },
      { radius: 208, minDist: 60 },
      { radius: 178, minDist: 60 },
    ])
    expect(chosenLater.radius).toBe(208)
  })

  it('S-08: minDist 92.14 では打ち切らず次候補へ進み、104.02 で打ち切る（後続候補は評価されない）', () => {
    const chosen = selectRadiusCandidate([
      { radius: 238, minDist: 92.14 },
      { radius: 208, minDist: 104.02 },
      // 打ち切り後に評価されないことの確認用に、あえて大きな値を置く
      { radius: 178, minDist: 300 },
    ])
    expect(chosen).toEqual({ radius: 208, minDist: 104.02 })
  })

  it('N-1: 候補が空の場合は Error を投げる', () => {
    expect(() => selectRadiusCandidate([])).toThrowError(
      new Error('selectRadiusCandidate: candidates が空です')
    )
  })

  it('S-09: 境界値そのものでは、minDist 97 では打ち切らず 98 で打ち切る（>= 判定）', () => {
    const chosen98 = selectRadiusCandidate([
      { radius: 238, minDist: 97 },
      { radius: 208, minDist: 98 },
      { radius: 178, minDist: 999 },
    ])
    expect(chosen98).toEqual({ radius: 208, minDist: 98 })

    const chosen99 = selectRadiusCandidate([
      { radius: 238, minDist: 99 },
      { radius: 208, minDist: 1000 },
    ])
    expect(chosen99).toEqual({ radius: 238, minDist: 99 })

    // 98 未満同士なら打ち切らず、全候補から最大の minDist を選ぶ
    const chosenBelow = selectRadiusCandidate([
      { radius: 238, minDist: 97 },
      { radius: 208, minDist: 97.5 },
    ])
    expect(chosenBelow).toEqual({ radius: 208, minDist: 97.5 })
  })
})

describe('StarChart の描画', () => {
  it('S-11: 中心からの放射線は日柱のみ太さ・色が異なり、他柱は細い金色になる', () => {
    const { container } = render(<StarChart fourPillars={distinctPillars} />)
    const radialLines = Array.from(container.querySelectorAll('line')).filter(
      (line) => line.getAttribute('x1') === '320' && line.getAttribute('y1') === '320'
    )
    expect(radialLines).toHaveLength(4)
    // 描画順は 年・月・日・時。3本目（日柱）だけが日干の五行色で太い
    const dayLine = radialLines[2]
    expect(dayLine.getAttribute('stroke')).toBe(ELEMENT_THEME['土'].color) // 日干 戊 = 土
    expect(dayLine.getAttribute('stroke-width')).toBe('2.2')
    radialLines.forEach((line, i) => {
      if (i === 2) return
      expect(line.getAttribute('stroke')).toBe('#E9C767')
      expect(line.getAttribute('stroke-width')).toBe('0.9')
    })
  })

  it('S-12: 中心に日柱の日干と、その五行の星であることが表示される', () => {
    const { container } = render(<StarChart fourPillars={distinctPillars} />)
    const texts = Array.from(container.querySelectorAll('text'))
    const centerStem = texts.find(
      (t) => t.textContent === '戊' && t.getAttribute('font-size') === '62'
    )
    expect(centerStem).toBeDefined()
    expect(texts.some((t) => t.textContent === '土の星')).toBe(true)
  })

  it('S-13: aria-label に四柱の干支と中心の日干が含まれる', () => {
    const { getByRole } = render(<StarChart fourPillars={distinctPillars} />)
    const img = getByRole('img')
    const label = img.getAttribute('aria-label') ?? ''
    expect(label).toContain('年柱甲子')
    expect(label).toContain('月柱丙卯')
    expect(label).toContain('日柱戊午')
    expect(label).toContain('時柱庚酉')
    expect(label).toContain('中心は日干の戊です')
  })
})
