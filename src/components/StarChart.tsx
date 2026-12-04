'use client'

import type { EarthlyBranch, FourPillars, StemBranch } from '@/lib/shichuu-suimei'
import { branchToElement, stemToElement, EARTHLY_BRANCHES } from '@/lib/shichuu-suimei'
import { ELEMENT_THEME, ElementIcon } from './icons'

/**
 * 命式星図（v5 の中心ビジュアル）
 *
 * 四柱推命の命式を「表」ではなく「星図盤」として描く。
 * 十二支には実在の方位がある（子=北・卯=東・午=南・酉=西）ため、
 * 4つの柱をその方位の軌道上に星（メダル）として配置し、
 * 中心に日干＝「あなた」を置く。
 * 星の外周の色は地支の五行、天干の文字色は天干の五行を表す。
 */

/** 地支の方位（北=0°、時計回り） */
export const BRANCH_ANGLE: Record<EarthlyBranch, number> = {
  子: 0,
  丑: 30,
  寅: 60,
  卯: 90,
  辰: 120,
  巳: 150,
  午: 180,
  未: 210,
  申: 240,
  酉: 270,
  戌: 300,
  亥: 330,
}

const CX = 320
const CY = 320

export function polar(r: number, deg: number) {
  const rad = (deg * Math.PI) / 180
  return { x: CX + r * Math.sin(rad), y: CY - r * Math.cos(rad) }
}

/** 星の軌道半径の候補（外→内の順に試す） */
export const RADIUS_CANDIDATES = [238, 208, 178, 150]

/** これ以上離れられれば十分として、内側の候補を試さない打ち切り距離 */
export const MIN_SEPARATION = 98

export interface RadiusCandidate {
  radius: number
  minDist: number
}

export interface PlacedStarPosition {
  radius: number
  x: number
  y: number
  minDist: number
}

/**
 * 半径候補の選択だけを切り出した純関数。
 * 候補を外→内の順に評価し、minDist が最大の候補を保持する
 * （同点では先に評価した＝外側の候補を保持する）。
 * minDist が MIN_SEPARATION 以上になった時点で打ち切る。
 * 候補が空の場合は Error を投げる。
 */
export function selectRadiusCandidate(candidates: RadiusCandidate[]): RadiusCandidate {
  if (candidates.length === 0) throw new Error('selectRadiusCandidate: candidates が空です')
  let chosen: RadiusCandidate = { radius: candidates[0].radius, minDist: -1 }
  for (const candidate of candidates) {
    if (candidate.minDist > chosen.minDist) chosen = candidate
    if (candidate.minDist >= MIN_SEPARATION) break
  }
  return chosen
}

/**
 * 方位角の列から星の配置（半径・座標）を決める純関数。
 *
 * 方位は絶対に崩さない（十二支の方位が星図の真実だから）。
 * その代わり、軌道半径の候補を外→内へ試し、すでに置いた星と
 * もっとも離れられる半径を選ぶ。同じ地支の重なりや、隣り合う
 * 方位への密集があっても、できるだけ離して「意図ある配置」に読めるようにする。
 * ただし同じ地支が3つ以上ある命式では、メダル同士が近接したり
 * 重なったりする場合がある。
 */
export function placeStars(angles: number[]): PlacedStarPosition[] {
  const placed: { x: number; y: number }[] = []
  return angles.map((angle) => {
    const candidates: RadiusCandidate[] = RADIUS_CANDIDATES.map((radius) => {
      const pos = polar(radius, angle)
      const minDist = placed.length
        ? Math.min(...placed.map((q) => Math.hypot(q.x - pos.x, q.y - pos.y)))
        : Number.POSITIVE_INFINITY
      return { radius, minDist }
    })
    const selected = selectRadiusCandidate(candidates)
    const pos = polar(selected.radius, angle)
    placed.push({ x: pos.x, y: pos.y })
    return { radius: selected.radius, x: pos.x, y: pos.y, minDist: selected.minDist }
  })
}

interface PillarSpec {
  key: 'year' | 'month' | 'day' | 'hour'
  title: string
  ruby: string
  en: string
  sb: StemBranch
}

interface StarChartProps {
  fourPillars: FourPillars
}

export default function StarChart({ fourPillars }: StarChartProps) {
  const pillars: PillarSpec[] = [
    { key: 'year', title: '年柱', ruby: 'ねんちゅう', en: 'YEAR', sb: fourPillars.year },
    { key: 'month', title: '月柱', ruby: 'げっちゅう', en: 'MONTH', sb: fourPillars.month },
    { key: 'day', title: '日柱', ruby: 'にっちゅう', en: 'DAY', sb: fourPillars.day },
    { key: 'hour', title: '時柱', ruby: 'じちゅう', en: 'HOUR', sb: fourPillars.hour },
  ]

  // 配置計算は placeStars（純関数）に切り出し済み。方位と半径の決め方はそちらを参照。
  const placements = placeStars(pillars.map((p) => BRANCH_ANGLE[p.sb.branch]))
  const stars = pillars.map((p, i) => {
    const placement = placements[i]
    return {
      ...p,
      angle: BRANCH_ANGLE[p.sb.branch],
      radius: placement.radius,
      x: placement.x,
      y: placement.y,
      stemElement: stemToElement(p.sb.stem),
      branchElement: branchToElement(p.sb.branch),
      delay: 0.55 + i * 0.22,
    }
  })

  const dayStem = fourPillars.day.stem
  const dayElement = stemToElement(dayStem)
  const dayTheme = ELEMENT_THEME[dayElement]

  // 外周の目盛り（60分刻み）
  const ticks = Array.from({ length: 60 }, (_, i) => {
    const deg = i * 6
    const long = i % 5 === 0
    const from = polar(long ? 276 : 282, deg)
    const to = polar(290, deg)
    return { ...from, x2: to.x, y2: to.y, long }
  })

  return (
    <div>
      <svg
        viewBox="0 0 640 640"
        className="mx-auto block w-full max-w-[520px]"
        role="img"
        aria-label={`あなたの星図。年柱${fourPillars.year.stem}${fourPillars.year.branch}、月柱${fourPillars.month.stem}${fourPillars.month.branch}、日柱${fourPillars.day.stem}${fourPillars.day.branch}、時柱${fourPillars.hour.stem}${fourPillars.hour.branch}。中心は日干の${dayStem}です。`}
      >
        <defs>
          <radialGradient id="chartCenter" cx="50%" cy="42%" r="65%">
            <stop offset="0%" stopColor="#2A2260" />
            <stop offset="70%" stopColor="#1E1948" />
            <stop offset="100%" stopColor="#14112F" />
          </radialGradient>
          <radialGradient id="chartDisk" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#1E1948" stopOpacity="0.25" />
            <stop offset="78%" stopColor="#14112F" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#0D0B26" stopOpacity="0.8" />
          </radialGradient>
        </defs>

        {/* 盤面 */}
        <circle cx={CX} cy={CY} r={300} fill="url(#chartDisk)" className="chart-fade" />
        <circle
          cx={CX}
          cy={CY}
          r={300}
          fill="none"
          stroke="#C9A94F"
          strokeWidth="1.6"
          pathLength={100}
          className="chart-draw"
        />
        <circle
          cx={CX}
          cy={CY}
          r={290}
          fill="none"
          stroke="#C9A94F"
          strokeWidth="0.7"
          opacity="0.45"
          pathLength={100}
          className="chart-draw"
          style={{ animationDelay: '0.15s' }}
        />

        {/* 目盛り */}
        <g stroke="#C9A94F" className="chart-fade" style={{ animationDelay: '0.3s' }}>
          {ticks.map((t, i) => (
            <line
              key={i}
              x1={t.x}
              y1={t.y}
              x2={t.x2}
              y2={t.y2}
              strokeWidth={t.long ? 1.4 : 0.8}
              opacity={t.long ? 0.75 : 0.4}
            />
          ))}
        </g>

        {/* 十二支の方位文字 */}
        <g className="chart-fade" style={{ animationDelay: '0.45s' }}>
          {EARTHLY_BRANCHES.map((branch) => {
            const pos = polar(262, BRANCH_ANGLE[branch])
            return (
              <text
                key={branch}
                x={pos.x}
                y={pos.y}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="14"
                fill="#CFC6AE"
                opacity="0.78"
                fontFamily="'Shippori Mincho B1', serif"
              >
                {branch}
              </text>
            )
          })}
        </g>

        {/* 軌道 */}
        <circle
          cx={CX}
          cy={CY}
          r={238}
          fill="none"
          stroke="#C9A94F"
          strokeWidth="1"
          strokeDasharray="1.5 5"
          opacity="0.5"
          className="chart-fade"
          style={{ animationDelay: '0.4s' }}
        />
        <circle
          cx={CX}
          cy={CY}
          r={190}
          fill="none"
          stroke="#C9A94F"
          strokeWidth="0.8"
          strokeDasharray="1.5 6"
          opacity="0.28"
          className="chart-fade"
          style={{ animationDelay: '0.5s' }}
        />

        {/* 中心から星への放射線。日柱の星だけは、中心の「あなた」と対である
            ことが分かるよう、日干の五行色で太く引く */}
        {stars.map((s) =>
          s.key === 'day' ? (
            <line
              key={`line-${s.key}`}
              x1={CX}
              y1={CY}
              x2={s.x}
              y2={s.y}
              stroke={dayTheme.color}
              strokeWidth="2.2"
              opacity="0.85"
              pathLength={100}
              className="chart-draw"
              style={{ animationDelay: `${s.delay - 0.25}s` }}
            />
          ) : (
            <line
              key={`line-${s.key}`}
              x1={CX}
              y1={CY}
              x2={s.x}
              y2={s.y}
              stroke="#E9C767"
              strokeWidth="0.9"
              opacity="0.32"
              pathLength={100}
              className="chart-draw"
              style={{ animationDelay: `${s.delay - 0.25}s` }}
            />
          )
        )}

        {/* 星座の結線：4つの星を 年→月→日→時 の順に結び、
            散らばりではなく「ひとつの星座」として読ませる */}
        <polyline
          points={stars.map((s) => `${s.x},${s.y}`).join(' ')}
          fill="none"
          stroke="#E9C767"
          strokeWidth="1"
          strokeDasharray="1.5 6"
          strokeLinecap="round"
          opacity="0.5"
          className="chart-fade"
          style={{ animationDelay: '1.05s' }}
        />

        {/* 柱の星（メダル） */}
        {stars.map((s) => {
          const stemTheme = ELEMENT_THEME[s.stemElement]
          const branchTheme = ELEMENT_THEME[s.branchElement]
          return (
            <g key={s.key} className="chart-star" style={{ animationDelay: `${s.delay}s` }}>
              {s.key === 'day' && (
                <>
                  {/* 日柱の星：中心のあなたと対であることを示す、金の波紋と印の星 */}
                  <circle
                    cx={s.x}
                    cy={s.y}
                    r={44}
                    fill="none"
                    stroke="#E9C767"
                    strokeWidth="1.2"
                    className="pulse-ring"
                  />
                  <path
                    d={`M ${s.x} ${s.y - 58} L ${s.x + 2.2} ${s.y - 51.8} L ${s.x + 8.5} ${s.y - 49.5} L ${s.x + 2.2} ${s.y - 47.2} L ${s.x} ${s.y - 41} L ${s.x - 2.2} ${s.y - 47.2} L ${s.x - 8.5} ${s.y - 49.5} L ${s.x - 2.2} ${s.y - 51.8} Z`}
                    fill="#E9C767"
                  />
                </>
              )}
              <circle
                cx={s.x}
                cy={s.y}
                r={38}
                fill="#14112F"
                stroke={branchTheme.color}
                strokeWidth="2"
              />
              <circle
                cx={s.x}
                cy={s.y}
                r={32}
                fill="none"
                stroke="#C9A94F"
                strokeWidth="0.7"
                opacity="0.4"
              />
              {s.key === 'day' && (
                <circle
                  cx={s.x}
                  cy={s.y}
                  r={41.5}
                  fill="none"
                  stroke="#E9C767"
                  strokeWidth="1"
                  opacity="0.85"
                />
              )}
              <text
                x={s.x}
                y={s.y - 13}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="14.5"
                fontWeight="700"
                fill={stemTheme.color}
                fontFamily="'Shippori Mincho B1', serif"
              >
                {s.sb.stem}
              </text>
              <text
                x={s.x}
                y={s.y + 9}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="23"
                fontWeight="800"
                fill="#FAF5EA"
                fontFamily="'Shippori Mincho B1', serif"
              >
                {s.sb.branch}
              </text>
              <text
                x={s.x}
                y={s.y + 27}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="9.5"
                fill="#CFC6AE"
                fontFamily="'Zen Kaku Gothic New', sans-serif"
              >
                {s.title}
              </text>
            </g>
          )
        })}

        {/* 中心：日干＝あなた */}
        <g className="center-in" style={{ animationDelay: '1.15s' }}>
          <circle
            cx={CX}
            cy={CY}
            r={102}
            fill="url(#chartCenter)"
            stroke="#C9A94F"
            strokeWidth="1.4"
          />
          <circle
            cx={CX}
            cy={CY}
            r={93}
            fill="none"
            stroke={dayTheme.color}
            strokeWidth="1.6"
            opacity="0.9"
          />
          <text
            x={CX}
            y={CY - 14}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="62"
            fontWeight="800"
            fill="#FAF5EA"
            fontFamily="'Shippori Mincho B1', serif"
          >
            {dayStem}
          </text>
          <text
            x={CX}
            y={CY + 34}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="13"
            fontWeight="700"
            fill={dayTheme.color}
            fontFamily="'Shippori Mincho B1', serif"
          >
            {dayElement}の星
          </text>
          <text
            x={CX}
            y={CY + 58}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="9.5"
            letterSpacing="3.5"
            fill="#E9C767"
            fontFamily="Cinzel, serif"
          >
            YOU — DAY
          </text>
        </g>
      </svg>

      {/* 星図の読み方（凡例）：柱ごとの内訳。
          v6 ではカードの枠を捨て、金のヘアラインと余白だけで区切る帯にした */}
      <div className="mx-auto mt-5 max-w-4xl">
        <div className="hairline-gold" aria-hidden="true" />
        <div className="grid grid-cols-2 lg:grid-cols-4">
          {stars.map((s, i) => (
            <div
              key={s.key}
              className={`reveal px-4 py-3.5 text-center lg:last:border-r-0 ${
                i % 2 === 0 ? 'border-r border-gold-line/15' : ''
              } ${i >= 2 ? 'border-t border-gold-line/15 lg:border-t-0' : ''} ${
                i > 0 ? 'lg:border-r lg:border-gold-line/15' : ''
              }`}
              style={{ animationDelay: `${0.35 + i * 0.1}s` }}
            >
              <p
                className={`on-night text-sm font-bold tracking-[0.3em] ${
                  s.key === 'day' ? 'text-gold-bright' : 'text-ivory'
                }`}
              >
                <ruby>
                  {s.title}
                  <rt>{s.ruby}</rt>
                </ruby>
              </p>
              <p className="mt-0.5 font-display text-[9px] font-semibold tracking-[0.34em] text-gold-bright">
                {s.en}
              </p>
              <div className="mt-2 font-mincho text-3xl font-bold tracking-[0.1em] text-ivory">
                {s.sb.stem}
                {s.sb.branch}
              </div>
              <div className="mt-2 flex items-center justify-center gap-4">
                <span
                  className="flex items-center gap-1.5 text-[11px] font-bold"
                  style={{ color: ELEMENT_THEME[s.stemElement].color }}
                >
                  <span className="text-[9px] font-semibold text-ivory-mute">天干</span>
                  <ElementIcon element={s.stemElement} className="h-4 w-4" />
                  {s.stemElement}
                </span>
                <span
                  className="flex items-center gap-1.5 text-[11px] font-bold"
                  style={{ color: ELEMENT_THEME[s.branchElement].color }}
                >
                  <span className="text-[9px] font-semibold text-ivory-mute">地支</span>
                  <ElementIcon element={s.branchElement} className="h-4 w-4" />
                  {s.branchElement}
                </span>
              </div>
              {s.key === 'day' && (
                <p className="mt-2 text-[10px] font-semibold tracking-[0.14em] text-gold-bright">
                  中心のあなたと対の星
                </p>
              )}
            </div>
          ))}
        </div>
        <div className="hairline-gold" aria-hidden="true" />
      </div>
    </div>
  )
}
