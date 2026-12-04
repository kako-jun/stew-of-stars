'use client'

import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
} from 'recharts'
import type { FiveElement } from '@/lib/shichuu-suimei'
import { ELEMENT_THEME } from './icons'

interface ElementRadarChartProps {
  elementCounts: Record<FiveElement, number>
  onElementClick?: (element: FiveElement) => void
}

export interface RadarChartDatum {
  element: FiveElement
  count: number
  fullMark: number
}

/**
 * レーダーの相対スケール計算を切り出した純関数。
 * 目盛りの上限は「いちばん多い五行の数」（ただし最小 1）に合わせ、
 * 目盛りは 0 から上限までの整数列、頂点データには実数をそのまま入れる。
 */
export function computeRadarScale(elementCounts: Record<FiveElement, number>) {
  const maxCount = Math.max(1, ...Object.values(elementCounts))
  const radiusTicks = Array.from({ length: maxCount + 1 }, (_, i) => i)
  const chartData: RadarChartDatum[] = (Object.keys(ELEMENT_THEME) as FiveElement[]).map(
    (element) => ({
      element,
      count: elementCounts[element],
      fullMark: maxCount,
    })
  )
  return { maxCount, radiusTicks, chartData }
}

/**
 * レーダーチャートのクリックデータから五行を取り出して通知する。
 * activePayload があればそれを優先し、なければ data.element を使う。
 * どちらも無い場合やコールバック未設定の場合は何もしない。
 */
export function handleRadarChartClick(
  data: unknown,
  onElementClick?: (element: FiveElement) => void
): void {
  const d = data as {
    activePayload?: { payload?: { element?: FiveElement } }[]
    element?: FiveElement
  } | null
  if (d && d.activePayload && d.activePayload[0]?.payload?.element && onElementClick) {
    onElementClick(d.activePayload[0].payload.element)
  } else if (d && d.element && onElementClick) {
    onElementClick(d.element)
  }
}

/**
 * 五行のバランスをレーダーチャートで表示
 * 夜空の上に、金のグリッドとグラデーションの面で描く本格チャート。
 *
 * v6：目盛りの上限は「いちばん多い五行の数」に合わせる相対スケールにした。
 * 以前は上限が 8 固定で、数の偏りが大きいと多角形が中心に小さく
 * 沈んでしまっていた。相対スケールでも誤解のないよう、
 * 頂点には実数を必ず併記し、左の分布バー（8 を上限とする絶対表示）と
 * 数値の役割を分担させる。軸の数字も実数のまま表示する。
 */
export default function ElementRadarChart({
  elementCounts,
  onElementClick,
}: ElementRadarChartProps) {
  const { maxCount, radiusTicks, chartData } = computeRadarScale(elementCounts)

  /** 頂点ラベル：五行の漢字を明朝で描き、その下に実数を必ず添える */
  const AngleTick = (props: any) => {
    const { x, y, payload } = props
    const element = payload.value as FiveElement
    const theme = ELEMENT_THEME[element]
    return (
      <g transform={`translate(${x},${y})`} style={{ cursor: 'pointer' }}>
        <circle r="15" fill="#14112F" stroke={theme.color} strokeWidth="1.4" />
        <text
          textAnchor="middle"
          dominantBaseline="central"
          fill="#FAF5EA"
          fontSize="15"
          fontWeight="700"
          fontFamily="'Shippori Mincho B1', serif"
        >
          {element}
        </text>
        <text
          y="27"
          textAnchor="middle"
          dominantBaseline="central"
          fill="#E9C767"
          fontSize="12"
          fontWeight="700"
          fontFamily="Cinzel, serif"
        >
          {elementCounts[element]}
        </text>
      </g>
    )
  }

  const handleClick = (data: any) => handleRadarChartClick(data, onElementClick)

  return (
    <div className="w-full">
      <ResponsiveContainer width="100%" height={300}>
        <RadarChart data={chartData} onClick={handleClick} outerRadius="70%">
          <defs>
            <radialGradient id="radarFillV3" cx="50%" cy="50%" r="65%">
              <stop offset="0%" stopColor="#E9C767" stopOpacity={0.75} />
              <stop offset="55%" stopColor="#C96F8E" stopOpacity={0.5} />
              <stop offset="100%" stopColor="#7A5FD0" stopOpacity={0.45} />
            </radialGradient>
          </defs>
          <PolarGrid stroke="#C9A94F" strokeOpacity={0.4} gridType="polygon" />
          <PolarAngleAxis dataKey="element" tick={<AngleTick />} />
          <PolarRadiusAxis
            angle={90}
            domain={[0, maxCount]}
            ticks={radiusTicks}
            tickCount={maxCount + 1}
            tick={{ fill: '#CFC6AE', fontSize: 11, fontFamily: 'Cinzel, serif' }}
            axisLine={false}
            stroke="#C9A94F"
            strokeOpacity={0.35}
          />
          <Radar
            name="五行"
            dataKey="count"
            stroke="#E9C767"
            strokeWidth={2.5}
            fill="url(#radarFillV3)"
            fillOpacity={1}
            dot={{ r: 4.5, fill: '#E9C767', stroke: '#14112F', strokeWidth: 1.5 }}
            activeDot={{ r: 6, fill: '#FAF5EA', stroke: '#E9C767', strokeWidth: 2 }}
            isAnimationActive
            animationBegin={250}
            animationDuration={1500}
            animationEasing="ease-out"
            style={{ cursor: 'pointer' }}
          />
        </RadarChart>
      </ResponsiveContainer>
      <p className="on-night mt-1 px-2 text-center text-xs leading-relaxed text-ivory-mute">
        レーダーの
        <ruby>
          目盛<rt>めも</rt>
        </ruby>
        りは、いちばん多い
        <ruby>
          五行<rt>ごぎょう</rt>
        </ruby>
        に合わせています。ほんとうの
        <ruby>
          数<rt>かず</rt>
        </ruby>
        は、漢字の下の数字と、左のバーを見てください。
      </p>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 pb-1">
        {(Object.keys(ELEMENT_THEME) as FiveElement[]).map((el) => (
          <button
            key={el}
            type="button"
            onClick={() => onElementClick?.(el)}
            className="flex items-center gap-1.5 text-sm text-ivory transition-opacity hover:opacity-75"
          >
            <span
              className="inline-block h-2.5 w-2.5 rounded-full border border-ivory/50"
              style={{ backgroundColor: ELEMENT_THEME[el].color }}
            />
            <span className="font-mincho font-bold">
              {el}
              <span className="ml-1 text-xs font-medium text-ivory-mute">{elementCounts[el]}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}
