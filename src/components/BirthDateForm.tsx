'use client'

import { useState } from 'react'
import type { BirthData } from '@/lib/shichuu-suimei'
import { OrnamentDivider, Star4 } from './icons'

interface BirthDateFormProps {
  onSubmit: (birthData: BirthData) => void
}

/**
 * 生年月日フォーム（v5「理想形」）
 *
 * 縦に積んだ「入力欄のリスト」ではなく、年・月・日・時を
 * 星図の座標のように横へ並べる。4つの星の位置を決める行為として
 * 入力を提示し、結果の星図へとつなげる。
 */
export default function BirthDateForm({ onSubmit }: BirthDateFormProps) {
  const [year, setYear] = useState('')
  const [month, setMonth] = useState('')
  const [day, setDay] = useState('')
  const [hour, setHour] = useState('12')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()

    const birthData: BirthData = {
      year: parseInt(year),
      month: parseInt(month),
      day: parseInt(day),
      hour: parseInt(hour),
    }

    onSubmit(birthData)
  }

  const currentYear = new Date().getFullYear()
  const isValid =
    year &&
    month &&
    day &&
    parseInt(year) >= 1900 &&
    parseInt(year) <= currentYear &&
    parseInt(month) >= 1 &&
    parseInt(month) <= 12 &&
    parseInt(day) >= 1 &&
    parseInt(day) <= 31

  const inputClass =
    'w-full border border-gold-line/60 bg-night-950/70 px-2 py-3 text-center font-display text-xl font-semibold tracking-[0.12em] text-ivory shadow-[inset_0_2px_8px_rgba(0,0,0,0.45)] transition-all placeholder:font-sans placeholder:text-sm placeholder:font-medium placeholder:tracking-normal placeholder:text-[#B7AECB] focus:border-gold-bright focus:outline-none focus:ring-2 focus:ring-gold-bright/35'

  const fields: {
    id: string
    label: string
    en: string
    term: React.ReactNode
    value: string
    set: (v: string) => void
    min: number
    max: number
    placeholder: string
  }[] = [
    {
      id: 'year',
      label: 'うまれた年',
      en: 'YEAR',
      term: (
        <ruby>
          生年<rt>せいねん</rt>
        </ruby>
      ),
      value: year,
      set: setYear,
      min: 1900,
      max: currentYear,
      placeholder: '1990',
    },
    {
      id: 'month',
      label: '月',
      en: 'MONTH',
      term: (
        <ruby>
          生月<rt>せいげつ</rt>
        </ruby>
      ),
      value: month,
      set: setMonth,
      min: 1,
      max: 12,
      placeholder: '1–12',
    },
    {
      id: 'day',
      label: '日',
      en: 'DAY',
      term: (
        <ruby>
          生日<rt>せいじつ</rt>
        </ruby>
      ),
      value: day,
      set: setDay,
      min: 1,
      max: 31,
      placeholder: '1–31',
    },
    {
      id: 'hour',
      label: '時',
      en: 'HOUR',
      term: (
        <ruby>
          生時<rt>せいじ</rt>
        </ruby>
      ),
      value: hour,
      set: setHour,
      min: 0,
      max: 23,
      placeholder: '0–23',
    },
  ]

  return (
    // v6：フォームも二重フレームのパネルをやめ、上下の金ヘアラインで区切る帯にした
    <form
      onSubmit={handleSubmit}
      className="band-night on-night relative mx-auto w-full max-w-2xl px-6 py-8 sm:px-10"
    >
      <div className="text-center">
        <p className="font-display text-[10px] font-semibold tracking-[0.42em] text-gold-bright">
          YOUR STAR CHART
        </p>
        <h2 className="mt-2 font-mincho text-2xl font-bold tracking-wide text-ivory">
          うまれた日を おしえてね
        </h2>
        <OrnamentDivider className="mx-auto mt-4 max-w-[240px]" />
        <p className="mt-4 text-sm leading-relaxed text-ivory-mute">
          あなたの
          <ruby>
            星図<rt>ほしず</rt>
          </ruby>
          を描くための、4つの
          <ruby>
            座標<rt>ざひょう</rt>
          </ruby>
          です。
        </p>
      </div>

      {/* 座標のように横へ並べる（モバイルは2×2） */}
      <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-[1.45fr_1fr_1fr_1.1fr]">
        {fields.map((f) => (
          <div key={f.id}>
            <label htmlFor={f.id} className="mb-2 block text-center">
              <span className="flex items-center justify-center gap-1.5">
                <Star4 className="h-2.5 w-2.5 text-gold-bright" />
                <span className="font-bold text-ivory">{f.label}</span>
              </span>
              <span className="mt-1 flex items-baseline justify-center gap-2">
                <span className="font-display text-[9px] font-semibold tracking-[0.3em] text-gold-bright">
                  {f.en}
                </span>
                <span className="text-[11px] text-ivory-mute">{f.term}</span>
              </span>
            </label>
            <input
              id={f.id}
              type="number"
              min={f.min}
              max={f.max}
              value={f.value}
              onChange={(e) => f.set(e.target.value)}
              className={inputClass}
              placeholder={f.placeholder}
              required={f.id !== 'hour'}
            />
          </div>
        ))}
      </div>
      <p className="mt-3 text-center text-xs text-ivory-mute">
        うまれた時が わからないときは 12（お昼）のままで だいじょうぶです
      </p>

      <button
        type="submit"
        disabled={!isValid}
        className="btn-sheen mt-8 flex w-full items-center justify-center gap-3 border border-gold-bright/70 bg-night-700 px-6 py-4 text-ivory shadow-[0_16px_34px_-12px_rgba(5,3,18,0.8)] transition-all hover:bg-night-800 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-night-700"
      >
        <Star4 className="h-4 w-4 text-gold-bright" />
        <span className="font-mincho text-lg font-bold tracking-[0.18em]">
          星のシチューを煮込む
        </span>
        <span className="font-display text-[10px] font-semibold tracking-[0.3em] text-gold-bright">
          START
        </span>
        <Star4 className="h-4 w-4 text-gold-bright" />
      </button>
      <p className="mt-3 text-center font-serif-en text-base italic text-ivory-mute">
        Start cooking your stars
      </p>
    </form>
  )
}
