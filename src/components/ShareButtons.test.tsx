import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { BirthData } from '@/lib/shichuu-suimei'
import ShareButtons from './ShareButtons'
import SiteShareButtons from './SiteShareButtons'

const birthData: BirthData = { year: 1990, month: 1, day: 1, hour: 12 }

describe('シェア文のハッシュタグ (#20)', () => {
  it('結果シェアの LINE URL にハッシュタグ付きのシェア文が含まれる', () => {
    const { container } = render(<ShareButtons birthData={birthData} />)
    const lineLink = [...container.querySelectorAll('a')].find((a) =>
      a.href.startsWith('https://line.me/')
    )
    expect(lineLink).toBeTruthy()
    const text = decodeURIComponent(lineLink!.href)
    expect(text).toContain('私の四柱推命の結果をシェア！ | Stew of Stars #四柱推命 #占い')
  })

  it('サイトシェアの X URL にハッシュタグ付きのシェア文が含まれる', () => {
    const { container } = render(<SiteShareButtons />)
    const twitterLink = [...container.querySelectorAll('a')].find((a) =>
      a.href.startsWith('https://twitter.com/intent/tweet')
    )
    expect(twitterLink).toBeTruthy()
    const text = decodeURIComponent(twitterLink!.href)
    expect(text).toContain('Stew of Stars - 四柱推命で運命を占う | 無料占いサイト #四柱推命 #占い')
  })
})
