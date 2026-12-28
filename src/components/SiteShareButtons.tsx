'use client'

import { OrnamentDivider, ShareIcon } from './icons'

/**
 * サイト自体をシェアするボタン（トップページ用）
 */
export default function SiteShareButtons() {
  const siteUrl = typeof window !== 'undefined' ? window.location.origin : ''
  const shareText = 'Stew of Stars - 四柱推命で運命を占う | 無料占いサイト #四柱推命 #占い'

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: shareText,
          text: shareText,
          url: siteUrl,
        })
      } catch (err) {
        console.error('Failed to share:', err)
      }
    }
  }

  const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(siteUrl)}`
  const facebookUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(siteUrl)}`
  const hatenaUrl = `https://b.hatena.ne.jp/entry/${encodeURIComponent(siteUrl)}`

  const snsClass =
    'flex flex-col items-center gap-2 border px-3 py-3.5 text-ivory transition-all hover:-translate-y-0.5'

  return (
    // v6：入力画面のシェアも二重フレームのパネルをやめ、罫と余白だけで置く
    <div className="on-night relative px-6 py-2 sm:px-10">
      <div className="text-center">
        <p className="font-display text-[10px] font-semibold tracking-[0.42em] text-gold-bright">
          SHARE THE ATELIER
        </p>
        <h3 className="mt-2 font-mincho text-xl font-bold text-ivory">この工房をシェア</h3>
        <OrnamentDivider className="mx-auto mt-4 max-w-[220px]" />
      </div>

      {'share' in navigator && (
        <button
          onClick={handleNativeShare}
          className="btn-sheen mx-auto mt-6 flex w-full max-w-md items-center justify-center gap-2.5 border border-gold-line bg-night-800 px-6 py-3.5 font-bold text-ivory transition-colors hover:bg-night-700"
        >
          <ShareIcon className="h-5 w-5 text-gold-bright" />
          シェアする
        </button>
      )}

      <div className="mx-auto mt-4 grid max-w-md grid-cols-3 gap-3">
        <a
          href={twitterUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={`${snsClass} border-ivory/25 bg-black/70 hover:bg-black`}
        >
          <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
          </svg>
          <span className="font-display text-[10px] font-semibold tracking-[0.24em]">X</span>
        </a>

        <a
          href={facebookUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={`${snsClass} border-[#7FA8E0]/50 bg-[#2563EB] hover:bg-[#1D4ED8]`}
        >
          <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
          </svg>
          <span className="font-display text-[10px] font-semibold tracking-[0.24em]">FACEBOOK</span>
        </a>

        <a
          href={hatenaUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={`${snsClass} border-[#7FB3E8]/50 bg-[#1D4ED8] hover:bg-[#1E40AF]`}
        >
          <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M20.47 0C22.42 0 24 1.58 24 3.53v16.94c0 1.95-1.58 3.53-3.53 3.53H3.53C1.58 24 0 22.42 0 20.47V3.53C0 1.58 1.58 0 3.53 0h16.94zM8.95 15.95H6.44V8.05h2.51v7.9zm10.56-3.26c0-2.15-1.39-3.11-3.1-3.11-1.71 0-3.1.96-3.1 3.11v.72c0 2.15 1.39 3.11 3.1 3.11 1.71 0 3.1-.96 3.1-3.11v-.72zm-3.1-5.94c1.94 0 5.37.84 5.37 5.12v.72c0 4.28-3.43 5.12-5.37 5.12-1.94 0-5.37-.84-5.37-5.12v-.72c0-4.28 3.43-5.12 5.37-5.12zm-8.86-.55c-.76 0-1.38.62-1.38 1.38s.62 1.38 1.38 1.38 1.38-.62 1.38-1.38-.62-1.38-1.38-1.38z" />
          </svg>
          <span className="font-display text-[10px] font-semibold tracking-[0.24em]">はてな</span>
        </a>
      </div>
    </div>
  )
}
