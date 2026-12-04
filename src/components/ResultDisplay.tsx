'use client'

import { useEffect, useState } from 'react'
import type { BirthData, FourPillars, FiveElement } from '@/lib/shichuu-suimei'
import { stemToElement, branchToElement, FIVE_ELEMENTS } from '@/lib/shichuu-suimei'
import { analyzePersonality } from '@/lib/interpretations'
import ElementRadarChart from './ElementRadarChart'
import ShareButtons from './ShareButtons'
import ElementDetailModal from './ElementDetailModal'
import StarChart from './StarChart'
import { ElementIcon, ELEMENT_THEME, FrameCorners, OrnamentDivider, Star4 } from './icons'

interface ResultDisplayProps {
  birthData: BirthData
  fourPillars: FourPillars
  onReset: () => void
}

/** 手紙の日付表記を整える純関数（例: 2026年 1月 5日） */
export function formatLetterDate(date: Date): string {
  return `${date.getFullYear()}年 ${date.getMonth() + 1}月 ${date.getDate()}日`
}

/**
 * 総合アドバイスを段落に分ける純関数。
 * 空行（改行2つ以上）でのみ分割し、空・空白のみの段落は落とす。
 */
export function splitAdviceParagraphs(advice: string): string[] {
  return advice.split(/\n{2,}/).filter((para) => para.trim().length > 0)
}

/** 四柱の天干・地支から五行カウントを数える純関数（4柱×2で合計は必ず 8） */
export function countElements(fourPillars: FourPillars): Record<FiveElement, number> {
  const elementCounts: Record<FiveElement, number> = {
    木: 0,
    火: 0,
    土: 0,
    金: 0,
    水: 0,
  }
  const pillars = [fourPillars.year, fourPillars.month, fourPillars.day, fourPillars.hour]
  pillars.forEach((pillar) => {
    elementCounts[stemToElement(pillar.stem)]++
    elementCounts[branchToElement(pillar.branch)]++
  })
  return elementCounts
}

/** 分布バーの幅（%）を返す純関数。レーダーの相対スケールとは独立した、8 上限の絶対スケール */
export function elementBarWidthPercent(count: number): number {
  return (count / 8) * 100
}

/**
 * 結果画面（v5「理想形」）
 *
 * レポートの縦積みではなく、3つの章で読む構成にした。
 *   序章：あなたの星図 — 命式そのものを星図盤として描き、全体像を一目で見せる
 *   第一章：あなたの星 — 日干の本質（結論を先に）
 *   第二章：星のめぐり — 五行バランス（根拠）
 *   第三章：工房からの手紙 — 総合アドバイスを手紙として届ける
 */
export default function ResultDisplay({ birthData, fourPillars, onReset }: ResultDisplayProps) {
  const [selectedElement, setSelectedElement] = useState<FiveElement | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [barsReady, setBarsReady] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => setBarsReady(true), 250)
    return () => clearTimeout(t)
  }, [])

  // 五行の分布を計算（純関数に切り出し済み）
  const elementCounts = countElements(fourPillars)

  // 性格分析を実行
  const personality = analyzePersonality(fourPillars, elementCounts)

  const elementBalanceMap = personality.elementBalance.reduce(
    (acc, balance) => {
      acc[balance.element] = balance
      return acc
    },
    {} as Record<FiveElement, (typeof personality.elementBalance)[0]>
  )

  const handleElementClick = (element: FiveElement) => {
    setSelectedElement(element)
    setIsModalOpen(true)
  }

  const handleCloseModal = () => {
    setIsModalOpen(false)
    setSelectedElement(null)
  }

  const dayTheme = ELEMENT_THEME[personality.dayStem.element]
  const letterDate = formatLetterDate(new Date())

  return (
    <div className="atelier-bg min-h-screen px-5 py-8 sm:py-10">
      <div className="mx-auto w-full max-w-5xl">
        {/* ヘッダー：星図が主役なので、見出しは小さく静かに */}
        <header className="reveal text-center">
          <p className="font-display text-[11px] font-semibold tracking-[0.5em] text-gold-bright">
            THE RESULT
          </p>
          <h1 className="on-night mt-3 font-mincho text-4xl font-bold tracking-[0.16em] text-ivory sm:text-5xl">
            あなたの
            <ruby>
              星図<rt>ほしず</rt>
            </ruby>
          </h1>
          <p className="mt-2 font-serif-en text-lg italic text-ivory-mute">
            Your Star Chart — drawn from your Four Pillars
          </p>
          {/* v6：日付は銘板の枠をやめ、星と文字だけで静かに置く */}
          <div className="mt-5 flex items-center justify-center gap-3">
            <Star4 className="h-3 w-3 text-gold-bright" />
            <p className="font-display text-base font-semibold tracking-[0.22em] text-ivory">
              {birthData.year}
              <span className="mx-1 text-gold-bright">.</span>
              {String(birthData.month).padStart(2, '0')}
              <span className="mx-1 text-gold-bright">.</span>
              {String(birthData.day).padStart(2, '0')}
              <span className="mx-2.5 text-gold-line">/</span>
              {String(birthData.hour).padStart(2, '0')}
              <span className="text-gold-bright">:</span>00
            </p>
            <span className="hidden text-xs text-ivory-mute sm:inline">
              {birthData.year}年 {birthData.month}月 {birthData.day}日 {birthData.hour}時 うまれ
            </span>
            <Star4 className="h-3 w-3 text-gold-bright" />
          </div>
        </header>

        {/* 序章：あなたの星図 */}
        <section className="reveal mt-8" style={{ animationDelay: '0.1s' }}>
          <StarChart fourPillars={fourPillars} />
          <p className="on-night mx-auto mt-5 max-w-xl text-center text-sm leading-loose text-ivory-mute">
            中心の星が、あなた自身を表す
            <ruby>
              日干<rt>にっかん</rt>
            </ruby>
            です。まわりの4つの星は、
            <ruby>
              年柱<rt>ねんちゅう</rt>
            </ruby>
            ・
            <ruby>
              月柱<rt>げっちゅう</rt>
            </ruby>
            ・
            <ruby>
              日柱<rt>にっちゅう</rt>
            </ruby>
            ・
            <ruby>
              時柱<rt>じちゅう</rt>
            </ruby>
            を、それぞれの
            <ruby>
              十二支<rt>じゅうにし</rt>
            </ruby>
            の
            <ruby>
              方位<rt>ほうい</rt>
            </ruby>
            に置きました。4つの星は
            <ruby>
              順<rt>じゅん</rt>
            </ruby>
            に点線で結ばれ、ひとつの
            <ruby>
              星座<rt>せいざ</rt>
            </ruby>
            になります。そのなかで
            <ruby>
              日柱<rt>にっちゅう</rt>
            </ruby>
            の星は、中心のあなたと
            <ruby>
              特別<rt>とくべつ</rt>
            </ruby>
            な線で結ばれた、対の星です。
          </p>
        </section>

        {/* 第一章：あなたの星（日干の本質） */}
        <section
          className="band-night reveal relative mt-12 px-6 py-7 sm:px-10"
          style={{ animationDelay: '0.1s' }}
        >
          <ChapterHeading chapter="第一章" en="CHAPTER ONE — YOUR STAR">
            あなたの
            <ruby>
              星<rt>ほし</rt>
            </ruby>
          </ChapterHeading>

          <div className="flex flex-col gap-7 sm:flex-row sm:items-start">
            <div className="flex shrink-0 flex-col items-center gap-2 pt-1 sm:w-36">
              <span
                className="flex h-24 w-24 items-center justify-center rounded-full border-2 bg-night-950/60"
                style={{ borderColor: dayTheme.color, color: dayTheme.color }}
              >
                <ElementIcon element={personality.dayStem.element} className="h-12 w-12" />
              </span>
              <p
                className="font-display text-[10px] font-semibold tracking-[0.34em]"
                style={{ color: dayTheme.color }}
              >
                {dayTheme.en} — {personality.dayStem.stem}
              </p>
            </div>
            <div className="min-w-0 flex-1 text-center sm:text-left">
              <h3 className="font-mincho text-3xl font-bold text-ivory sm:text-4xl">
                {personality.dayStem.title}
              </h3>
              <p className="mt-3 leading-loose text-ivory">{personality.dayStem.description}</p>
              {/* v6：特性は小さな箱を並べず、星の箇条書きとして開く */}
              <ul className="mt-6 grid gap-x-8 text-left sm:grid-cols-2">
                {personality.dayStem.traits.map((trait, index) => (
                  <li
                    key={index}
                    className="flex items-start gap-2.5 border-b border-gold-line/15 py-3"
                  >
                    <Star4 className="mt-1 h-3.5 w-3.5 shrink-0 text-gold-bright" />
                    <span className="leading-relaxed text-ivory">{trait}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* 第二章：星のめぐり（五行バランス）
            v6：二重フレームのパネルをやめ、面の濃淡（ベール）だけで区切る */}
        <section
          className="veil-night reveal relative mt-10 px-6 py-7 sm:px-9"
          style={{ animationDelay: '0.1s' }}
        >
          <ChapterHeading chapter="第二章" en="CHAPTER TWO — THE FIVE ELEMENTS">
            <ruby>
              星<rt>ほし</rt>
            </ruby>
            のめぐり
          </ChapterHeading>
          <p className="-mt-1 mb-7 text-center text-sm text-ivory-mute sm:text-left">
            あなたの星図には、
            <ruby>
              五行<rt>ごぎょう</rt>
            </ruby>
            の力が こう流れています。気になる
            <ruby>
              五行<rt>ごぎょう</rt>
            </ruby>
            を押すと、くわしい
            <ruby>
              説明<rt>せつめい</rt>
            </ruby>
            が見られます。
          </p>
          <div className="grid items-center gap-8 lg:grid-cols-[1.05fr_1fr] lg:gap-10">
            {/* 左：分布バー */}
            <div className="space-y-3">
              {FIVE_ELEMENTS.map((element, i) => {
                const theme = ELEMENT_THEME[element]
                const count = elementCounts[element]
                return (
                  <button
                    key={element}
                    type="button"
                    onClick={() => handleElementClick(element)}
                    className="group flex w-full items-center gap-4 text-left"
                  >
                    <span
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 bg-night-950/60 transition-transform group-hover:scale-110"
                      style={{ borderColor: theme.color, color: theme.color }}
                    >
                      <ElementIcon element={element} className="h-6 w-6" />
                    </span>
                    <span className="w-16 shrink-0">
                      <span
                        className="font-mincho text-2xl font-bold leading-none"
                        style={{ color: theme.color }}
                      >
                        {element}
                      </span>
                      <span className="mt-0.5 block font-display text-[9px] font-semibold tracking-[0.28em] text-ivory-mute">
                        {theme.en}
                      </span>
                    </span>
                    <span className="relative h-4 flex-1 overflow-hidden rounded-full bg-white/10 shadow-[inset_0_1px_3px_rgba(0,0,0,0.55)]">
                      <span
                        className="bar-grow absolute inset-y-0 left-0 rounded-full"
                        style={{
                          width: barsReady ? `${elementBarWidthPercent(count)}%` : '0%',
                          transitionDelay: `${i * 140}ms`,
                          background: `linear-gradient(90deg, ${theme.color}B3 0%, ${theme.color} 70%)`,
                        }}
                      />
                      <span className="absolute inset-0 rounded-full bg-gradient-to-b from-white/20 to-transparent" />
                    </span>
                    <span className="w-10 shrink-0 text-right font-display text-2xl font-bold text-ivory">
                      {count}
                      <span className="ml-0.5 align-middle text-xs font-semibold text-ivory-mute">
                        こ
                      </span>
                    </span>
                  </button>
                )
              })}
            </div>
            {/* 右：レーダーチャート */}
            <div className="border-t border-gold-line/25 pt-6 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
              <ElementRadarChart
                elementCounts={elementCounts}
                onElementClick={handleElementClick}
              />
            </div>
          </div>
        </section>

        {/* 第三章：工房からの手紙（総合アドバイス） */}
        <section className="reveal mt-12" style={{ animationDelay: '0.1s' }}>
          <ChapterHeading chapter="第三章" en="CHAPTER THREE — A LETTER">
            工房からの
            <ruby>
              手紙<rt>てがみ</rt>
            </ruby>
          </ChapterHeading>

          <div className="panel-night relative mx-auto max-w-3xl px-6 py-7 sm:px-10 sm:py-9">
            <FrameCorners tone="night" />
            <div className="letter-lines px-1 sm:px-3">
              <div className="flex items-baseline justify-between gap-4">
                <p className="font-mincho text-base font-bold tracking-[0.14em] text-ivory">
                  星屑工房より
                </p>
                <p className="text-sm text-ivory-mute">{letterDate}</p>
              </div>
              <div className="mt-6 space-y-5">
                {splitAdviceParagraphs(personality.overallAdvice).map((para, i) => (
                  <p
                    key={i}
                    className="on-night text-base leading-loose text-ivory sm:text-lg sm:leading-loose"
                  >
                    {para}
                  </p>
                ))}
              </div>
              <OrnamentDivider className="mx-auto mt-8 max-w-[220px]" />
              <p className="mt-5 text-center">
                <span className="font-serif-en text-lg italic text-ivory-mute">
                  Yours in the stars,
                </span>
                <span className="mt-1 block font-mincho text-base font-bold tracking-[0.24em] text-ivory">
                  星屑工房
                </span>
                <span className="mt-0.5 block font-display text-[9px] font-semibold tracking-[0.4em] text-gold-bright">
                  HOSHIKUZU ATELIER
                </span>
              </p>
            </div>
          </div>
        </section>

        {/* シェア */}
        <div className="reveal mt-12" style={{ animationDelay: '0.1s' }}>
          <ShareButtons birthData={birthData} />
        </div>

        {/* リセット */}
        <div className="reveal mt-10 text-center" style={{ animationDelay: '0.15s' }}>
          <button
            onClick={onReset}
            className="btn-sheen border border-gold-line bg-night-900 px-9 py-3.5 text-ivory shadow-[0_16px_34px_-12px_rgba(5,3,18,0.8)] transition-all hover:bg-night-800"
          >
            <span className="font-mincho text-base font-bold tracking-[0.18em]">もう一度占う</span>
            <span className="ml-3 font-display text-[10px] font-semibold tracking-[0.3em] text-gold-bright">
              TRY AGAIN
            </span>
          </button>
        </div>
      </div>

      <ElementDetailModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        balance={selectedElement ? elementBalanceMap[selectedElement] : null}
      />
    </div>
  )
}

/** 章見出し（v5：事務的な「No.」をやめ、物語の章として左寄せで提示する） */
function ChapterHeading({
  chapter,
  en,
  children,
}: {
  chapter: string
  en: string
  children: React.ReactNode
}) {
  return (
    <div className="mb-7">
      <div className="flex items-end gap-4">
        <p className="font-mincho text-xl font-bold tracking-[0.2em] text-gold-bright">{chapter}</p>
        <p className="pb-0.5 font-display text-[10px] font-semibold tracking-[0.4em] text-ivory-mute">
          {en}
        </p>
        <span className="hairline-gold mb-2 hidden flex-1 sm:block" />
      </div>
      <h2 className="on-night mt-2 font-mincho text-3xl font-bold tracking-wide text-ivory sm:text-4xl">
        {children}
      </h2>
    </div>
  )
}
