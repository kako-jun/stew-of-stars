import { useState, useEffect } from 'react'
import BirthDateForm from './BirthDateForm'
import StewAnimation from './StewAnimation'
import ResultDisplay from './ResultDisplay'
import SiteShareButtons from './SiteShareButtons'
import { calculateFourPillars, type BirthData, type FourPillars } from '../lib/shichuu-suimei'
import { decodeBirthDataFromUrl, encodeBirthDataToUrl } from '../lib/url-utils'
import { setPwaAppState } from '../lib/pwa'
import InstallPrompt from './InstallPrompt'
import { Star4, Crescent } from './icons'

type AppState = 'input' | 'cooking' | 'result'

/**
 * 入力画面（v5「理想形」）
 *
 * 「ランディングページ＋フォーム」ではなく、儀式の「扉」として設計した。
 * 大きなバナー画像は置かず、結果画面の中心になる「星図盤」と同じ円の
 * モチーフで鍋の絵を収め、タイトルと入力を1画面に収める。
 * ここで見る円が、結果では星図として開く——という一貫した体験にする。
 */
export default function Home() {
  const [state, setState] = useState<AppState>('input')
  const [birthData, setBirthData] = useState<BirthData | null>(null)
  const [fourPillars, setFourPillars] = useState<FourPillars | null>(null)

  // PWA の更新フローへ画面状態を知らせる（煮込み中は再起動を待たせるため。Issue #16）
  useEffect(() => {
    setPwaAppState(state)
  }, [state])

  // URLパラメータから生年月日を読み取って結果を表示
  useEffect(() => {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    const dataParam = params.get('d')
    if (dataParam) {
      const decoded = decodeBirthDataFromUrl(dataParam)
      if (decoded) {
        setBirthData(decoded)
        const pillars = calculateFourPillars(decoded)
        setFourPillars(pillars)
        setState('result')
      }
    }
  }, [])

  const handleSubmit = (data: BirthData) => {
    setBirthData(data)
    const pillars = calculateFourPillars(data)
    setFourPillars(pillars)

    // URLを更新
    const encoded = encodeBirthDataToUrl(data)
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', `/?d=${encoded}`)
    }

    setState('cooking')
  }

  const handleCookingComplete = () => {
    setState('result')
  }

  const handleReset = () => {
    setState('input')
    setBirthData(null)
    setFourPillars(null)
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', '/')
    }
  }

  if (state === 'cooking') {
    return <StewAnimation onComplete={handleCookingComplete} />
  }

  if (state === 'result' && birthData && fourPillars) {
    return <ResultDisplay birthData={birthData} fourPillars={fourPillars} onReset={handleReset} />
  }

  return (
    <main className="atelier-bg flex min-h-screen flex-col justify-center px-5 py-10">
      <div className="mx-auto w-full max-w-3xl">
        {/* 工房の看板 */}
        <div
          className="reveal flex items-center justify-center gap-3 text-gold-bright"
          style={{ animationDelay: '0.05s' }}
        >
          <span className="hairline-gold w-10 sm:w-16" />
          <Crescent className="h-4 w-4" />
          <p className="font-display text-[11px] font-semibold tracking-[0.5em] sm:text-xs">
            HOSHIKUZU ATELIER
          </p>
          <Star4 className="h-4 w-4" />
          <span className="hairline-gold w-10 sm:w-16" />
        </div>

        {/* 星図盤の円：結果で開く星図と対になる「扉」のモチーフ */}
        <div
          className="reveal relative mx-auto mt-9 h-52 w-52 sm:h-60 sm:w-60"
          style={{ animationDelay: '0.15s' }}
        >
          {/* 軌道リングと、ゆっくり周回する星 */}
          <div
            className="absolute -inset-4 rounded-full border border-gold-line/40"
            aria-hidden="true"
          />
          <div className="spin-slower absolute -inset-4" aria-hidden="true">
            <Star4 className="absolute -top-[7px] left-1/2 h-3.5 w-3.5 -translate-x-1/2 text-gold-bright" />
            <Star4 className="absolute -bottom-[5px] left-1/2 h-2.5 w-2.5 -translate-x-1/2 text-gold-bright opacity-70" />
          </div>
          <div
            className="absolute -inset-1.5 rounded-full border border-gold-line/25"
            aria-hidden="true"
          />
          {/* 円形の窓：星屑シチューの鍋（生成画） */}
          <div className="absolute inset-0 overflow-hidden rounded-full border-2 border-gold-line shadow-[0_30px_70px_-20px_rgba(5,3,18,0.9)]">
            <img
              src="/images/hero-pot.webp"
              alt="星空の下で、星屑が渦を巻いて立ちのぼる真鍮のシチュー鍋"
              className="block h-full w-full object-cover object-[center_40%]"
              loading="eager"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-night-950/45 via-transparent to-transparent" />
          </div>
          {/* 銘板 */}
          <div className="absolute -bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap border border-gold-line bg-night-900 px-5 py-1.5 shadow-lg">
            <Star4 className="h-3 w-3 text-gold-bright" />
            <span className="font-mincho text-sm font-bold tracking-[0.3em] text-ivory">
              星屑工房
            </span>
            <Star4 className="h-3 w-3 text-gold-bright" />
          </div>
        </div>

        {/* タイトル */}
        <div className="reveal mt-11 text-center" style={{ animationDelay: '0.25s' }}>
          <h1 className="font-display text-4xl font-bold leading-tight tracking-[0.14em] text-ivory sm:text-5xl">
            STEW{' '}
            <span className="font-serif-en font-medium normal-case italic tracking-normal text-gold-bright">
              of
            </span>{' '}
            STARS
          </h1>
          <p className="on-night mt-3 font-mincho text-xl font-bold tracking-[0.2em] text-ivory sm:text-2xl">
            星のシチューで占う{' '}
            <ruby>
              四柱推命<rt>しちゅうすいめい</rt>
            </ruby>
          </p>
          <p className="mx-auto mt-5 max-w-xl leading-loose text-ivory">
            うまれた日には、あなたの星のレシピが かくれています。 星屑工房が
            ことこと煮込んで、あなたの星図を描きます。
          </p>
          <p className="mt-2.5 font-serif-en text-base italic text-ivory-mute">
            Your fate, slow-cooked in the stars.
          </p>
        </div>

        {/* 入力フォーム：星の座標 */}
        <div className="reveal mt-9" style={{ animationDelay: '0.35s' }}>
          <BirthDateForm onSubmit={handleSubmit} />
        </div>

        {/* サイトシェア */}
        <div className="reveal mt-7" style={{ animationDelay: '0.45s' }}>
          <SiteShareButtons />
        </div>

        {/* インストール案内（インストール済み・抑制期間中は何も出ない。Issue #16） */}
        <InstallPrompt />

        <p className="mt-9 text-center font-display text-[10px] tracking-[0.4em] text-ivory-mute">
          STEW OF STARS — FOUR PILLARS OF DESTINY
        </p>
      </div>
    </main>
  )
}
