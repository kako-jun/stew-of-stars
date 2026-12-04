import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

/*
 * global.css の prefers-reduced-motion 分類を固定するテスト。
 *
 * 背景：Issue #10 で、animation を持つクラスが reduce ブロックに
 * 入っていない（＝分類漏れ）ことが静かに再発した。ここでは
 * 「animation / transition を持つセレクタは全て reduce ブロックで
 * 分類されていること」を CSS 本文から動的に列挙して検証し、
 * 新しいアニメーションが増えたときに分類漏れを検出できるようにする。
 */

// jsdom 環境では import.meta.url が file スキームにならないため、実行時の cwd（リポジトリルート）から解決する
const css = readFileSync(resolve(process.cwd(), 'src/styles/global.css'), 'utf-8')

const REDUCE_QUERY = '@media (prefers-reduced-motion: reduce)'

/** 先頭が startIndex の `{` に対応する `}` の位置を返す（波括弧の対応付け） */
function matchingBrace(text: string, openIndex: number): number {
  let depth = 0
  for (let i = openIndex; i < text.length; i++) {
    if (text[i] === '{') depth++
    if (text[i] === '}') {
      depth--
      if (depth === 0) return i
    }
  }
  throw new Error('対応する } が見つからない')
}

/** CSS コメントを取り除く（コメント文がセレクタ側に混入して誤認しないため） */
function stripComments(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, '')
}

/** @keyframes ブロックを取り除く（中の % セレクタを通常ルールと誤認しないため） */
function stripKeyframes(text: string): string {
  let result = text
  for (;;) {
    const idx = result.indexOf('@keyframes')
    if (idx === -1) return result
    const open = result.indexOf('{', idx)
    const close = matchingBrace(result, open)
    result = result.slice(0, idx) + result.slice(close + 1)
  }
}

/** セレクタ文字列を正規化する（空白の揺れを吸収） */
function normalizeSelector(selector: string): string {
  return selector.trim().replace(/\s+/g, ' ')
}

/**
 * CSS 断片から「セレクタ -> 宣言本文」の Map を作る。
 * グループ化されたセレクタ（`.a, .b { ... }`）は個別エントリに展開する。
 */
function parseRules(fragment: string): Map<string, string> {
  const rules = new Map<string, string>()
  const cleaned = stripKeyframes(stripComments(fragment))
  const rulePattern = /([^{}]+)\{([^{}]*)\}/g
  let match: RegExpExecArray | null
  while ((match = rulePattern.exec(cleaned)) !== null) {
    const selectors = match[1].split(',').map(normalizeSelector).filter(Boolean)
    const body = match[2]
    for (const selector of selectors) {
      rules.set(selector, body)
    }
  }
  return rules
}

// reduce ブロックとその外側を分離する
const reduceStart = css.indexOf(REDUCE_QUERY)
const reduceOpen = css.indexOf('{', reduceStart)
const reduceClose = matchingBrace(css, reduceOpen)
const reduceCss = css.slice(reduceOpen + 1, reduceClose)
const outsideCss = css.slice(0, reduceStart) + css.slice(reduceClose + 1)

const reduceRules = parseRules(reduceCss)
const outsideRules = parseRules(outsideCss)

/** animation（none 以外）または transition を宣言しているセレクタの一覧 */
function motionSelectors(rules: Map<string, string>): string[] {
  const selectors: string[] = []
  for (const [selector, body] of rules) {
    const hasAnimation = /(^|;)\s*animation\s*:\s*(?!none\b)[^;]+/.test(body)
    const hasTransition = /(^|;)\s*transition\s*:\s*(?!none\b)[^;]+/.test(body)
    if (hasAnimation || hasTransition) selectors.push(selector)
  }
  return selectors.sort()
}

const animatedOutside = motionSelectors(outsideRules)

/*
 * 現在知られているモーション持ちセレクタの全量。
 * 動的列挙が本命のガードだが、クラス自体が丸ごと削除された場合は
 * 列挙からも消えて検出できないため、既知の集合も別途固定する。
 * （.float-y / .spoke-flow は現行 CSS に存在しないため含めない）
 */
const KNOWN_MOTION_SELECTORS = [
  '.pulse-ring',
  '.reveal',
  '.twinkle',
  '.steam',
  '.chip-fall',
  '.ripple-ring',
  '.bubble',
  '.star-burst',
  '.btn-sheen:hover::after',
  '.spin-slow',
  '.spin-slower',
  '.chart-draw',
  '.chart-fade',
  '.chart-star',
  '.center-in',
  '.bar-grow', // animation ではなく transition（width）を持つ
].sort()

function expectDeclaration(body: string | undefined, property: string, value: string) {
  expect(body, '対象セレクタのルールが存在すること').toBeDefined()
  const pattern = new RegExp(`(^|;)\\s*${property}\\s*:\\s*${value}(?![\\d.])\\s*(;|$)`)
  expect(pattern.test(body as string), `${property}: ${value} が宣言されていること`).toBe(true)
}

describe('global.css の prefers-reduced-motion 分類', () => {
  it('M-01: reduce ブロックが存在する', () => {
    expect(reduceStart).toBeGreaterThanOrEqual(0)
    expect(reduceRules.size).toBeGreaterThan(0)
  })

  it('M-02: animation / transition を持つ全セレクタが reduce ブロックで分類されている（動的列挙）', () => {
    expect(animatedOutside.length).toBeGreaterThan(0)
    const unclassified = animatedOutside.filter((selector) => !reduceRules.has(selector))
    expect(unclassified).toEqual([])
  })

  it('M-03: 既知のモーション持ちセレクタが全て現行 CSS に存在する（クラス削除の検出）', () => {
    const missing = KNOWN_MOTION_SELECTORS.filter(
      (selector) => !animatedOutside.includes(selector)
    )
    expect(missing).toEqual([])
    expect(animatedOutside).toEqual(KNOWN_MOTION_SELECTORS)
  })

  it('M-04: 一過性の落下チップ（.chip-fall）は reduce で animation: none かつ opacity: 0（隠す）', () => {
    const body = reduceRules.get('.chip-fall')
    expectDeclaration(body, 'animation', 'none')
    expectDeclaration(body, 'opacity', '0')
  })

  it('M-05: 一過性の波紋（.ripple-ring）は reduce で animation: none かつ opacity: 0（隠す）', () => {
    const body = reduceRules.get('.ripple-ring')
    expectDeclaration(body, 'animation', 'none')
    expectDeclaration(body, 'opacity', '0')
  })

  it('M-06: 完成時の星（.star-burst）は reduce で animation: none かつ opacity: 1（静止して残す）', () => {
    const body = reduceRules.get('.star-burst')
    expectDeclaration(body, 'animation', 'none')
    expectDeclaration(body, 'opacity', '1')
  })

  it('M-07: ボタンのシーン（.btn-sheen:hover::after）は reduce で animation: none', () => {
    const body = reduceRules.get('.btn-sheen:hover::after')
    expectDeclaration(body, 'animation', 'none')
  })
})

describe('global.css の通常時（非 reduce）のアニメーション定義は不変', () => {
  it('M-08: .chip-fall / .ripple-ring / .star-burst の基本ルールはメディア特性の外で animation を定義し続けている', () => {
    expect(outsideRules.get('.chip-fall')).toContain('animation: chip-fall')
    expect(outsideRules.get('.ripple-ring')).toContain('animation: ripple-ring')
    expect(outsideRules.get('.star-burst')).toContain('animation: star-burst')
  })

  it('M-09: .btn-sheen:hover::after の基本ルールはメディア特性の外で sheen-sweep を定義し続けている', () => {
    expect(outsideRules.get('.btn-sheen:hover::after')).toContain('animation: sheen-sweep')
  })
})
