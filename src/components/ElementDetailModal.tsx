'use client'

import { useEffect } from 'react'
import type { FiveElement } from '@/lib/shichuu-suimei'
import { ElementIcon, ELEMENT_THEME, OrnamentDivider, Star4 } from './icons'

interface ElementBalance {
  element: FiveElement
  count: number
  status: 'excess' | 'balanced' | 'lacking'
  interpretation: string
  practicalAdvice?: string[]
}

interface ElementDetailModalProps {
  isOpen: boolean
  onClose: () => void
  balance: ElementBalance | null
}

/**
 * 五行要素の詳細を表示するモーダル
 */
export default function ElementDetailModal({ isOpen, onClose, balance }: ElementDetailModalProps) {
  // ESCキーで閉じる
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    if (isOpen) {
      document.addEventListener('keydown', handleEsc)
      document.body.style.overflow = 'hidden'
    }
    return () => {
      document.removeEventListener('keydown', handleEsc)
      document.body.style.overflow = 'unset'
    }
  }, [isOpen, onClose])

  if (!isOpen || !balance) return null

  const theme = ELEMENT_THEME[balance.element]
  const statusLabel =
    balance.status === 'excess' ? '多め' : balance.status === 'lacking' ? '少なめ' : 'ちょうど良い'
  const statusColor =
    balance.status === 'excess'
      ? 'bg-[#9A3412] text-white'
      : balance.status === 'lacking'
        ? 'bg-[#2563A0] text-white'
        : 'bg-[#2F7D4F] text-white'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-night-950/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="dialog-night on-night relative max-h-[90vh] w-full max-w-2xl overflow-y-auto px-6 py-8 sm:px-9"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={`${balance.element}の くわしい説明`}
      >
        {/* ヘッダー */}
        <div className="mb-5 flex items-start justify-between">
          <div className="flex items-center gap-4">
            <span
              className="flex h-16 w-16 items-center justify-center rounded-full border-2 bg-night-950/60"
              style={{ borderColor: theme.color, color: theme.color }}
            >
              <ElementIcon element={balance.element} className="h-9 w-9" />
            </span>
            <div>
              <p
                className="font-display text-[10px] font-semibold tracking-[0.34em]"
                style={{ color: theme.color }}
              >
                {theme.en}
              </p>
              <h2 className="font-mincho text-4xl font-bold leading-tight text-ivory">
                {balance.element}
                <span className="ml-3 align-middle text-base font-bold text-ivory-mute">
                  {balance.count} こ
                </span>
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-ivory-mute transition-colors hover:bg-white/10 hover:text-ivory"
            aria-label="閉じる"
          >
            <svg
              className="h-6 w-6"
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* ステータスバッジ */}
        <div className="mb-5 flex items-center gap-3">
          <span
            className={`inline-block px-4 py-1.5 text-sm font-bold tracking-[0.14em] ${statusColor}`}
          >
            {statusLabel}
          </span>
          <span className="hairline-gold flex-1" />
        </div>

        {/* 解釈（v6：内側の箱もやめ、ヘアライン区切りの開いた節にした） */}
        <div className="mb-5 border-b border-gold-line/25 pb-5">
          <h3 className="mb-2 flex items-center gap-2 font-mincho text-lg font-bold text-ivory">
            <Star4 className="h-4 w-4 text-gold-bright" />
            <ruby>
              解釈<rt>かいしゃく</rt>
            </ruby>
          </h3>
          <p className="leading-loose text-ivory">{balance.interpretation}</p>
        </div>

        {/* 具体的なアドバイス */}
        {balance.practicalAdvice && balance.practicalAdvice.length > 0 && (
          <div>
            <h3 className="mb-3 flex items-center gap-2 font-mincho text-lg font-bold text-ivory">
              <Star4 className="h-4 w-4 text-gold-bright" />
              {balance.status === 'lacking' ? '取り入れ方' : 'バランスの取り方'}
            </h3>
            <ul className="space-y-2.5">
              {balance.practicalAdvice.map((advice, index) => (
                <li key={index} className="flex items-start gap-2.5 leading-relaxed text-ivory">
                  <Star4 className="mt-1.5 h-3 w-3 shrink-0 text-gold-bright" />
                  <span>{advice}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <OrnamentDivider className="mx-auto mt-7 max-w-[220px]" />

        {/* 閉じるボタン */}
        <div className="mt-6 text-center">
          <button
            onClick={onClose}
            className="btn-sheen border border-gold-line bg-night-900 px-9 py-3 font-mincho text-base font-bold tracking-[0.18em] text-ivory transition-all hover:bg-night-800"
          >
            閉じる
          </button>
        </div>
      </div>
    </div>
  )
}
