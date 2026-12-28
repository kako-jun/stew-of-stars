'use client'

import { useState } from 'react'
import type { BirthData } from '@/lib/shichuu-suimei'
import { generateShareUrl } from '@/lib/url-utils'
import { CheckIcon, CopyIcon, LinkIcon, OrnamentDivider, ShareIcon } from './icons'

interface ShareButtonsProps {
  birthData: BirthData
}

/**
 * 結果画面用のシェアボタン
 * Web Share API、LINE、URLコピー
 */
export default function ShareButtons({ birthData }: ShareButtonsProps) {
  const [copied, setCopied] = useState(false)

  const shareUrl = typeof window !== 'undefined' ? generateShareUrl(birthData) : ''
  const shareText = '私の四柱推命の結果をシェア！ | Stew of Stars #四柱推命 #占い'

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (err) {
      console.error('Failed to copy URL:', err)
    }
  }

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: shareText,
          text: shareText,
          url: shareUrl,
        })
      } catch (err) {
        console.error('Failed to share:', err)
      }
    }
  }

  const lineUrl = `https://line.me/R/msg/text/?${encodeURIComponent(`${shareText} ${shareUrl}`)}`

  return (
    // v6：シェアも二重フレームのパネルをやめ、罫と余白だけで静かに置く
    <div className="on-night relative px-6 py-2 sm:px-10">
      <div className="text-center">
        <p className="font-display text-[10px] font-semibold tracking-[0.42em] text-gold-bright">
          SHARE
        </p>
        <h3 className="mt-2 flex items-center justify-center gap-2 font-mincho text-2xl font-bold text-ivory">
          <LinkIcon className="h-5 w-5 text-gold-bright" />
          <ruby>
            結果<rt>けっか</rt>
          </ruby>
          をシェア
        </h3>
        <OrnamentDivider className="mx-auto mt-4 max-w-[220px]" />
      </div>

      <div className="mx-auto mt-6 max-w-md space-y-3">
        {'share' in navigator && (
          <button
            onClick={handleNativeShare}
            className="btn-sheen flex w-full items-center justify-center gap-2.5 border border-gold-line bg-night-900 px-6 py-3.5 font-bold text-ivory transition-all hover:bg-night-800"
          >
            <ShareIcon className="h-5 w-5 text-gold-bright" />
            シェアする
            <span className="text-xs font-medium text-ivory-mute">
              X / Instagram / Facebook など
            </span>
          </button>
        )}

        <a
          href={lineUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2.5 bg-[#15803D] px-6 py-3.5 font-bold text-white transition-opacity hover:opacity-85"
        >
          <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M19.365 9.863c.349 0 .63.285.63.631 0 .345-.281.63-.63.63H17.61v1.125h1.755c.349 0 .63.283.63.63 0 .344-.281.629-.63.629h-2.386c-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63h2.386c.346 0 .627.285.627.63 0 .349-.281.63-.63.63H17.61v1.125h1.755zm-3.855 3.016c0 .27-.174.51-.432.596-.064.021-.133.031-.199.031-.211 0-.391-.09-.51-.25l-2.443-3.317v2.94c0 .344-.279.629-.631.629-.346 0-.626-.285-.626-.629V8.108c0-.27.173-.51.43-.595.06-.023.136-.033.194-.033.195 0 .375.104.495.254l2.462 3.33V8.108c0-.345.282-.63.63-.63.345 0 .63.285.63.63v4.771zm-5.741 0c0 .344-.282.629-.631.629-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63.346 0 .628.285.628.63v4.771zm-2.466.629H4.917c-.345 0-.63-.285-.63-.629V8.108c0-.345.285-.63.63-.63.348 0 .63.285.63.63v4.141h1.756c.348 0 .629.283.629.63 0 .344-.282.629-.629.629M24 10.314C24 4.943 18.615.572 12 .572S0 4.943 0 10.314c0 4.811 4.27 8.842 10.035 9.608.391.082.923.258 1.058.59.12.301.079.766.038 1.08l-.164 1.02c-.045.301-.24 1.186 1.049.645 1.291-.539 6.916-4.078 9.436-6.975C23.176 14.393 24 12.458 24 10.314" />
          </svg>
          <span>LINEで送る</span>
        </a>

        <button
          onClick={handleCopyUrl}
          className="flex w-full items-center justify-center gap-2.5 border border-gold-line/50 bg-white/5 px-6 py-3.5 font-bold text-ivory transition-colors hover:bg-white/10"
        >
          {copied ? (
            <>
              <CheckIcon className="h-5 w-5 text-[#4FC97E]" />
              コピーしました
            </>
          ) : (
            <>
              <CopyIcon className="h-5 w-5 text-gold-bright" />
              URLをコピー
            </>
          )}
        </button>
      </div>

      <p className="mx-auto mt-5 max-w-md overflow-hidden text-ellipsis whitespace-nowrap text-center text-xs text-ivory-mute">
        {shareUrl}
      </p>
    </div>
  )
}
