/**
 * Stew of Stars v3 — SVGアイコン集
 * 絵文字は使わず、線画のSVGで世界観を統一する。
 */
import type { FiveElement } from '@/lib/shichuu-suimei'

interface IconProps {
  className?: string
  style?: React.CSSProperties
}

/** 四芒星（星屑工房のシンボル） */
export function Star4({ className = '', style }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      style={style}
      aria-hidden="true"
    >
      <path d="M12 1.5 L14.1 9.9 L22.5 12 L14.1 14.1 L12 22.5 L9.9 14.1 L1.5 12 L9.9 9.9 Z" />
    </svg>
  )
}

/** 三日月 */
export function Crescent({ className = '', style }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      style={style}
      aria-hidden="true"
    >
      <path d="M20.6 14.2A8.8 8.8 0 1 1 9.8 3.4a7.2 7.2 0 0 0 10.8 10.8Z" />
    </svg>
  )
}

/** 五行アイコン（線画） */
export function ElementIcon({
  element,
  className = '',
  style,
}: IconProps & { element: FiveElement }) {
  const common = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className,
    style,
    'aria-hidden': true,
  }
  switch (element) {
    case '木':
      return (
        <svg {...common}>
          <path d="M12 2.8 17.6 9.4h-3L18.4 14H5.6l3.8-4.6h-3L12 2.8Z" />
          <path d="M12 14v4.4" />
          <path d="M5 21.2h14" />
          <path d="M9.4 21.2c.8-1.1 1.6-1.6 2.6-1.6s1.8.5 2.6 1.6" />
        </svg>
      )
    case '火':
      return (
        <svg {...common}>
          <path d="M12 2.6c.9 3.2-3 4.9-3 8a3 3 0 0 0 6 0c0-1.1-.6-2-1.2-2.9 2.3 1.2 4 3.4 4 6A5.8 5.8 0 0 1 6.2 14.7C6.2 8.6 12 6.4 12 2.6Z" />
          <path d="M9.8 21.2h4.4" />
        </svg>
      )
    case '土':
      return (
        <svg {...common}>
          <path d="M3.5 19.5 9 9.8l3.2 4.4L15 8l5.5 11.5" />
          <path d="M2.8 21.2h18.4" />
          <path d="M7.4 15.8h9.8" strokeWidth={1.3} />
        </svg>
      )
    case '金':
      return (
        <svg {...common}>
          <path d="M7 3.8h10l3.6 5L12 20.4 3.4 8.8 7 3.8Z" />
          <path d="M3.4 8.8h17.2" />
          <path d="M12 20.4 8.6 8.8 12 3.8l3.4 5L12 20.4Z" strokeWidth={1.3} />
        </svg>
      )
    case '水':
      return (
        <svg {...common}>
          <path d="M12 2.8c0 0-6.3 7-6.3 11.4a6.3 6.3 0 0 0 12.6 0C18.3 9.8 12 2.8 12 2.8Z" />
          <path d="M8.8 15.4c.9 1 2 1.5 3.2 1.5 1.5 0 2.8-.8 3.6-2" strokeWidth={1.3} />
        </svg>
      )
  }
}

/**
 * 五行のテーマカラーと読み・英字
 * v4: 夜空地（#1E1948〜#2A2260）で 4.5:1 以上を実測済みの明るい色に刷新。
 * 最も明るい地 #2A2260 に対しても 木6.68 / 火6.07 / 土6.29 / 金10.40 / 水6.10。
 */
export const ELEMENT_THEME: Record<FiveElement, { color: string; reading: string; en: string }> = {
  木: { color: '#4FC97E', reading: 'もく', en: 'WOOD' },
  火: { color: '#FF8A66', reading: 'か', en: 'FIRE' },
  土: { color: '#D9A45B', reading: 'ど', en: 'EARTH' },
  金: { color: '#D9DEE8', reading: 'ごん', en: 'METAL' },
  水: { color: '#6FB1E8', reading: 'すい', en: 'WATER' },
}

/** 罫線＋星のオーナメント区切り（v4: 夜空地専用） */
export function OrnamentDivider({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center gap-3 ${className}`} aria-hidden="true">
      <span className="hairline-gold flex-1" />
      <Star4 className="h-2.5 w-2.5 text-gold-bright opacity-70" />
      <Star4 className="h-3.5 w-3.5 text-gold-bright" />
      <Star4 className="h-2.5 w-2.5 text-gold-bright opacity-70" />
      <span className="hairline-gold flex-1" />
    </div>
  )
}

/** パネルの四隅に小さな星を置く装飾 */
export function FrameCorners({ tone = 'night' }: { tone?: 'night' | 'ivory' }) {
  const c = tone === 'ivory' ? 'text-gold' : 'text-gold-bright'
  const base = 'pointer-events-none absolute h-3 w-3'
  return (
    <span aria-hidden="true">
      <Star4 className={`${base} ${c} left-2 top-2`} />
      <Star4 className={`${base} ${c} right-2 top-2`} />
      <Star4 className={`${base} ${c} bottom-2 left-2`} />
      <Star4 className={`${base} ${c} bottom-2 right-2`} />
    </span>
  )
}

/** セクション見出し（No.＋英字ラベル＋和文見出し）v4: 夜空地専用 */
export function SectionHeading({
  no,
  en,
  children,
}: {
  no: string
  en: string
  children: React.ReactNode
}) {
  return (
    <div className="mb-6 text-center">
      <p className="font-display text-[11px] font-semibold tracking-[0.42em] text-gold-bright">
        No.{no} — {en}
      </p>
      <h2 className="mt-2 font-mincho text-3xl font-bold tracking-wide text-ivory">{children}</h2>
      <OrnamentDivider className="mx-auto mt-4 max-w-xs" />
    </div>
  )
}

/** シェア（送る）アイコン */
export function ShareIcon({ className = '' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="6" cy="12" r="2.6" />
      <circle cx="17.5" cy="5.5" r="2.6" />
      <circle cx="17.5" cy="18.5" r="2.6" />
      <path d="M8.3 10.8 15.2 6.7M8.3 13.2l6.9 4.1" />
    </svg>
  )
}

/** リンクアイコン */
export function LinkIcon({ className = '' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M10.5 13.5a4 4 0 0 0 5.7 0l3-3a4 4 0 1 0-5.7-5.7l-1.5 1.5" />
      <path d="M13.5 10.5a4 4 0 0 0-5.7 0l-3 3a4 4 0 1 0 5.7 5.7l1.5-1.5" />
    </svg>
  )
}

/** コピーアイコン */
export function CopyIcon({ className = '' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect x="9" y="9" width="11" height="12" rx="1.5" />
      <path d="M5 15H4a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 4 3h9A1.5 1.5 0 0 1 14.5 4.5V6" />
    </svg>
  )
}

/** チェックアイコン */
export function CheckIcon({ className = '' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M4.5 12.5 9.8 17.8 19.5 6.5" />
    </svg>
  )
}

/** 電球ではなく「ひらめき」を星で表すヒントアイコン */
export function HintStar({ className = '' }: IconProps) {
  return (
    <span
      className={`relative inline-flex items-center justify-center ${className}`}
      aria-hidden="true"
    >
      <Star4 className="h-full w-full" />
    </span>
  )
}
