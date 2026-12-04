'use client'

import { useEffect, useRef, useState } from 'react'
import { Star4, Crescent, OrnamentDivider } from './icons'

interface StewAnimationProps {
  onComplete: () => void
}

type Phase = 'falling' | 'cooking' | 'complete'

interface Chip {
  id: number
  char: string
  x: number
  rot: number
}

/** 落とす具材：干支の漢字と五行の漢字（絵文字は使わない） */
const INGREDIENTS = [
  '子',
  '丑',
  '寅',
  '卯',
  '辰',
  '巳',
  '午',
  '未',
  '申',
  '酉',
  '戌',
  '亥',
  '木',
  '火',
  '土',
  '金',
  '水',
  '星',
]

/** 背景の瞬く星（座標は viewBox 640x470 基準） */
const STARS: { x: number; y: number; s: number; d: number }[] = [
  { x: 52, y: 60, s: 10, d: 0 },
  { x: 120, y: 130, s: 7, d: 0.7 },
  { x: 88, y: 240, s: 8, d: 1.3 },
  { x: 560, y: 54, s: 11, d: 0.4 },
  { x: 600, y: 170, s: 7, d: 1.8 },
  { x: 540, y: 260, s: 8, d: 0.9 },
  { x: 200, y: 44, s: 7, d: 2.1 },
  { x: 430, y: 36, s: 8, d: 1.1 },
  { x: 490, y: 120, s: 6, d: 2.6 },
  { x: 160, y: 190, s: 6, d: 1.6 },
  { x: 36, y: 340, s: 7, d: 2.3 },
  { x: 606, y: 330, s: 7, d: 0.2 },
]

const TOTAL_MS = 6000

/** 具材チップを追加してよい経過時間（ms）の上限。これを超えたら追加しない */
export const CHIP_ADD_LIMIT_MS = 2700

/** 具材チップの保持上限 */
export const MAX_CHIPS = 12

/** プログレス（%）から点灯する星座ノード数を決める純関数 */
export function litNodesForProgress(progress: number): number {
  return progress < 8 ? 1 : progress < 38 ? 2 : progress < 62 ? 3 : progress < 88 ? 4 : 5
}

/** チップを1件追加する純関数。保持上限を超える分は古いものから落とす */
export function appendChip(chips: Chip[], chip: Chip): Chip[] {
  return [...chips.slice(-(MAX_CHIPS - 1)), chip]
}

export default function StewAnimation({ onComplete }: StewAnimationProps) {
  const [phase, setPhase] = useState<Phase>('falling')
  const [chips, setChips] = useState<Chip[]>([])
  const [progress, setProgress] = useState(0)
  const idRef = useRef(0)
  const doneRef = useRef(false)

  useEffect(() => {
    const start = Date.now()

    const progressTimer = setInterval(() => {
      const elapsed = Date.now() - start
      setProgress(Math.min(100, (elapsed / TOTAL_MS) * 100))
    }, 60)

    const chipTimer = setInterval(() => {
      const elapsed = Date.now() - start
      if (elapsed > CHIP_ADD_LIMIT_MS) return
      const char = INGREDIENTS[Math.floor(Math.random() * INGREDIENTS.length)]
      const chip: Chip = {
        id: idRef.current++,
        char,
        x: Math.random() * 190 - 95,
        rot: Math.random() * 56 - 28,
      }
      setChips((prev) => appendChip(prev, chip))
    }, 300)

    const t1 = setTimeout(() => setPhase('cooking'), 3000)
    const t2 = setTimeout(() => setPhase('complete'), 5000)
    const t3 = setTimeout(() => {
      if (!doneRef.current) {
        doneRef.current = true
        onComplete()
      }
    }, TOTAL_MS)

    return () => {
      clearInterval(progressTimer)
      clearInterval(chipTimer)
      clearTimeout(t1)
      clearTimeout(t2)
      clearTimeout(t3)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const litNodes = litNodesForProgress(progress)

  return (
    <div className="atelier-bg flex min-h-screen flex-col items-center justify-center px-5 py-10">
      <p className="reveal font-display text-[11px] font-semibold tracking-[0.5em] text-gold-bright">
        NOW COOKING
      </p>
      <h2
        className="on-night reveal mt-3 font-mincho text-2xl font-bold tracking-[0.2em] text-ivory"
        style={{ animationDelay: '0.1s' }}
      >
        星屑工房の
        <ruby>
          煮込<rt>にこ</rt>
        </ruby>
        み中
      </h2>

      {/* シーン */}
      <div className="reveal relative mt-2 w-[min(560px,94vw)]" style={{ animationDelay: '0.2s' }}>
        <svg
          viewBox="0 0 640 470"
          className="block w-full"
          role="img"
          aria-label="星屑シチューを煮込む鍋のイラスト"
        >
          <defs>
            <linearGradient id="potBody" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#C98A4B" />
              <stop offset="45%" stopColor="#9A6535" />
              <stop offset="100%" stopColor="#66401F" />
            </linearGradient>
            <linearGradient id="goldBand" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#8A6414" />
              <stop offset="50%" stopColor="#E9C767" />
              <stop offset="100%" stopColor="#8A6414" />
            </linearGradient>
            <radialGradient id="stewGlow" cx="0.5" cy="0.5" r="0.55">
              <stop offset="0%" stopColor="#FFE9A8" />
              <stop offset="55%" stopColor="#E9A94F" />
              <stop offset="100%" stopColor="#B06F28" />
            </radialGradient>
            <filter id="softBlur" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="4" />
            </filter>
          </defs>

          {/* 瞬く星 */}
          {STARS.map((s, i) => (
            <path
              key={i}
              d="M0 -7 L1.8 -1.8 L7 0 L1.8 1.8 L0 7 L-1.8 1.8 L-7 0 L-1.8 -1.8 Z"
              fill="#E9C767"
              className="twinkle"
              style={{ animationDelay: `${s.d}s` }}
              transform={`translate(${s.x} ${s.y}) scale(${s.s / 7})`}
            />
          ))}

          {/* 軌道リング（煮込み中だけゆっくり回る） */}
          {phase !== 'falling' && (
            <g className="spin-slow" opacity={0.75}>
              <circle
                cx="320"
                cy="330"
                r="196"
                fill="none"
                stroke="#C9A94F"
                strokeWidth="1"
                strokeDasharray="2 9"
              />
              <path
                d="M0 -7 L1.8 -1.8 L7 0 L1.8 1.8 L0 7 L-1.8 1.8 L-7 0 L-1.8 -1.8 Z"
                fill="#E9C767"
                transform="translate(320 134)"
              />
              <path
                d="M0 -7 L1.8 -1.8 L7 0 L1.8 1.8 L0 7 L-1.8 1.8 L-7 0 L-1.8 -1.8 Z"
                fill="#E9C767"
                transform="translate(124 330) scale(0.7)"
              />
              <path
                d="M0 -7 L1.8 -1.8 L7 0 L1.8 1.8 L0 7 L-1.8 1.8 L-7 0 L-1.8 -1.8 Z"
                fill="#E9C767"
                transform="translate(516 330) scale(0.7)"
              />
            </g>
          )}

          {/* 湯気 */}
          <g filter="url(#softBlur)" stroke="#F5EFE0" fill="none" strokeLinecap="round">
            <path
              className="steam"
              style={{ animationDelay: '0s' }}
              d="M272 268 C258 232 286 214 272 178 C262 152 276 132 286 116"
              strokeWidth="9"
              opacity="0"
            />
            <path
              className="steam"
              style={{ animationDelay: '1.1s' }}
              d="M322 262 C308 224 338 206 324 168 C314 140 330 122 340 104"
              strokeWidth="11"
              opacity="0"
            />
            <path
              className="steam"
              style={{ animationDelay: '2.2s' }}
              d="M372 268 C360 234 386 216 374 182 C364 154 378 136 388 120"
              strokeWidth="8"
              opacity="0"
            />
          </g>

          {/* 鍋：脚 */}
          <rect x="238" y="428" width="20" height="18" rx="5" fill="#4A2F16" />
          <rect x="382" y="428" width="20" height="18" rx="5" fill="#4A2F16" />

          {/* 鍋：取っ手 */}
          <path
            d="M172 322 C126 320 122 356 170 360"
            fill="none"
            stroke="#8A5A2B"
            strokeWidth="11"
            strokeLinecap="round"
          />
          <path
            d="M468 322 C514 320 518 356 470 360"
            fill="none"
            stroke="#8A5A2B"
            strokeWidth="11"
            strokeLinecap="round"
          />

          {/* 鍋：胴体 */}
          <path
            d="M168 302 L472 302 C472 372 442 428 384 436 L256 436 C198 428 168 372 168 302 Z"
            fill="url(#potBody)"
          />
          <path
            d="M168 302 L472 302 L472 326 C400 336 240 336 168 326 Z"
            fill="url(#goldBand)"
            opacity="0.95"
          />

          {/* 鍋の紋：三日月と星 */}
          <g fill="#E9C767" opacity="0.92">
            <path
              d="M336 356a26 26 0 1 1-18-44 21 21 0 0 0 18 44Z"
              transform="translate(-8 22) scale(0.92)"
            />
            <path
              d="M0 -9 L2.3 -2.3 L9 0 L2.3 2.3 L0 9 L-2.3 2.3 L-9 0 L-2.3 -2.3 Z"
              transform="translate(356 372)"
            />
            <path
              d="M0 -6 L1.6 -1.6 L6 0 L1.6 1.6 L0 6 L-1.6 1.6 L-6 0 L-1.6 -1.6 Z"
              transform="translate(268 388) scale(0.8)"
              opacity="0.7"
            />
            <path
              d="M0 -6 L1.6 -1.6 L6 0 L1.6 1.6 L0 6 L-1.6 1.6 L-6 0 L-1.6 -1.6 Z"
              transform="translate(392 402) scale(0.8)"
              opacity="0.7"
            />
          </g>

          {/* シチューの表面 */}
          <ellipse cx="320" cy="300" rx="152" ry="21" fill="#5A3A1A" />
          <ellipse cx="320" cy="298" rx="140" ry="17" fill="url(#stewGlow)" />

          {/* 着水の波紋（落下フェーズ） */}
          {phase === 'falling' && (
            <g fill="none" stroke="#FFF3C4" strokeWidth="2">
              <ellipse
                className="ripple-ring"
                style={{ animationDelay: '0s' }}
                cx="282"
                cy="298"
                rx="26"
                ry="6"
              />
              <ellipse
                className="ripple-ring"
                style={{ animationDelay: '0.55s' }}
                cx="352"
                cy="300"
                rx="30"
                ry="7"
              />
              <ellipse
                className="ripple-ring"
                style={{ animationDelay: '1.1s' }}
                cx="318"
                cy="296"
                rx="22"
                ry="5"
              />
            </g>
          )}

          {/* 泡（煮込み・完成フェーズ） */}
          {phase !== 'falling' && (
            <g fill="#FFE9A8">
              <circle
                className="bubble"
                style={{ animationDelay: '0s' }}
                cx="268"
                cy="297"
                r="7"
                opacity="0.9"
              />
              <circle
                className="bubble"
                style={{ animationDelay: '0.5s' }}
                cx="308"
                cy="301"
                r="5"
                opacity="0.85"
              />
              <circle
                className="bubble"
                style={{ animationDelay: '1s' }}
                cx="344"
                cy="296"
                r="8"
                opacity="0.9"
              />
              <circle
                className="bubble"
                style={{ animationDelay: '1.5s' }}
                cx="376"
                cy="300"
                r="5"
                opacity="0.8"
              />
              <circle
                className="bubble"
                style={{ animationDelay: '0.8s' }}
                cx="238"
                cy="300"
                r="4"
                opacity="0.75"
              />
              <circle
                className="bubble"
                style={{ animationDelay: '1.9s' }}
                cx="402"
                cy="297"
                r="4"
                opacity="0.75"
              />
            </g>
          )}

          {/* 完成：星の放射 */}
          {phase === 'complete' && (
            <g fill="#E9C767">
              {[
                { x: 190, y: 210, s: 1.2, d: '0s' },
                { x: 452, y: 196, s: 1.4, d: '0.1s' },
                { x: 320, y: 128, s: 1.6, d: '0.05s' },
                { x: 128, y: 300, s: 0.9, d: '0.15s' },
                { x: 512, y: 296, s: 0.9, d: '0.2s' },
              ].map((b, i) => (
                <path
                  key={i}
                  className="star-burst"
                  style={{ animationDelay: b.d }}
                  d="M0 -10 L2.6 -2.6 L10 0 L2.6 2.6 L0 10 L-2.6 2.6 L-10 0 L-2.6 -2.6 Z"
                  transform={`translate(${b.x} ${b.y}) scale(${b.s})`}
                />
              ))}
            </g>
          )}
        </svg>

        {/* 落ちてくる具材チップ（漢字のメダル） */}
        {phase === 'falling' &&
          chips.map((chip) => (
            <div
              key={chip.id}
              className="chip-fall pointer-events-none absolute left-1/2 top-[9%] flex h-11 w-11 items-center justify-center rounded-full border border-gold-line bg-night-800 shadow-[0_10px_24px_rgba(5,3,18,0.6)]"
              style={
                {
                  marginLeft: chip.x,
                  '--rot': `${chip.rot}deg`,
                } as React.CSSProperties
              }
            >
              <span className="font-mincho text-lg font-bold text-ivory">{chip.char}</span>
              <Star4 className="absolute -right-1 -top-1 h-3 w-3 text-gold-bright" />
            </div>
          ))}
      </div>

      {/* 星座プログレス */}
      <div className="reveal mt-2 w-[min(420px,88vw)]" style={{ animationDelay: '0.3s' }}>
        <div className="relative flex items-center justify-between px-1">
          <span className="absolute left-3 right-3 top-1/2 h-px -translate-y-1/2 bg-gold-line/30" />
          <span
            className="absolute left-3 top-1/2 h-px -translate-y-1/2 bg-gold-bright transition-all duration-150 ease-linear"
            style={{ width: `calc(${progress}% - 0px)`, maxWidth: 'calc(100% - 24px)' }}
          />
          {[0, 1, 2, 3, 4].map((i) => (
            <span
              key={i}
              className={`relative z-10 flex h-6 w-6 items-center justify-center rounded-full border transition-all duration-500 ${
                i < litNodes
                  ? 'border-gold-bright bg-night-800 text-gold-bright shadow-[0_0_14px_rgba(233,199,103,0.55)]'
                  : 'border-gold-line/40 bg-night-900 text-gold-line/40'
              }`}
            >
              <Star4 className="h-3 w-3" />
            </span>
          ))}
        </div>
      </div>

      {/* メッセージ */}
      <div
        className="on-night reveal mt-6 min-h-[4.5rem] text-center"
        style={{ animationDelay: '0.4s' }}
      >
        {phase === 'falling' && (
          <p className="text-lg font-medium leading-relaxed text-ivory">
            星と
            <ruby>
              干支<rt>えと</rt>
            </ruby>
            と
            <ruby>
              五行<rt>ごぎょう</rt>
            </ruby>
            を お
            <ruby>
              鍋<rt>なべ</rt>
            </ruby>
            に入れています
          </p>
        )}
        {phase === 'cooking' && (
          <p className="text-lg font-medium leading-relaxed text-ivory">
            あなたの
            <ruby>
              運命<rt>うんめい</rt>
            </ruby>
            を じっくり
            <ruby>
              煮込<rt>にこ</rt>
            </ruby>
            んでいます
          </p>
        )}
        {phase === 'complete' && (
          <p className="font-mincho text-2xl font-bold tracking-[0.2em] text-gold-bright">
            できあがりです
          </p>
        )}
        <OrnamentDivider className="mx-auto mt-4 max-w-[220px]" />
        <p className="mt-3 flex items-center justify-center gap-2 font-serif-en text-base italic text-ivory-mute">
          <Crescent className="h-3.5 w-3.5 text-gold-bright" />
          {phase === 'complete'
            ? 'Your stew of stars is ready'
            : 'Slow-cooking your fate in the stars'}
        </p>
      </div>
    </div>
  )
}
