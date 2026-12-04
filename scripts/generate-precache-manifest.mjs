// ビルド後に dist/ を走査して、dist/sw.js のプレースホルダ
// （__CACHE_VERSION__ / __PRECACHE_URLS__）を実値に置き換える（Issue #16）。
//
// - PRECACHE_URLS: dist 内の全ファイル（sw.js 自身と下記の除外分を除く）。ルートの
//   index.html は `/` として登録する（ナビゲーションのフォールバック先とキーを揃える）。
// - CACHE_VERSION: 対象ファイルの「パス＋内容ハッシュ」から作るハッシュ。実アセットが
//   少しでも変われば変わるので、新しい版は新しい SW として認識される。
//   sw.js 自身は生成後に変わるため対象から外す（自己参照で毎回変わるのを防ぐ）。
// - 除外: sitemap の XML と robots.txt は precache 一覧にもバージョン計算にも入れない。
//   オフライン対応が要らない上に、sitemap はビルド時刻（<lastmod>）を含むため、
//   入れると同一ソースの再ビルドでも版数が毎回変わり、全ユーザーが更新 overlay と
//   全ファイル再 precache を踏んでしまう。

import { createHash } from 'node:crypto'
import { readFile, readdir, writeFile } from 'node:fs/promises'
import { dirname, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

export const SW_FILENAME = 'sw.js'
export const CACHE_VERSION_PLACEHOLDER = '__CACHE_VERSION__'
export const PRECACHE_URLS_PLACEHOLDER = '__PRECACHE_URLS__'

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  const files = []
  for (const entry of entries) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) files.push(...(await walk(full)))
    else if (entry.isFile()) files.push(full)
  }
  return files
}

/** ファイルパス（dist 相対・POSIX 区切り）を precache 用 URL へ変換する */
export function toPrecacheUrl(relPath) {
  if (relPath === 'index.html') return '/'
  if (relPath.endsWith('/index.html')) return `/${relPath.slice(0, -'index.html'.length)}`
  return `/${relPath}`
}

/**
 * precache 一覧とバージョン計算から外すファイルか（dist 相対・POSIX 区切りで判定）。
 * sitemap の XML（sitemap.xml / sitemap-index.xml / sitemap-0.xml 等）と robots.txt は
 * オフライン不要で、sitemap はビルド時刻を含むため版数を無意味に押し上げる。
 */
export function isPrecacheExcluded(relPath) {
  if (relPath === 'robots.txt') return true
  const base = relPath.split('/').pop() ?? ''
  return /^sitemap.*\.xml$/.test(base)
}

/** dist 内の precache 対象 URL をソート済みで返す（sw.js 自身と除外ファイルは除く） */
export async function collectPrecacheUrls(distDir) {
  const files = await walk(distDir)
  const urls = files
    .map((file) => relative(distDir, file).split(sep).join('/'))
    .filter((rel) => rel !== SW_FILENAME && !isPrecacheExcluded(rel))
    .map(toPrecacheUrl)
  return [...new Set(urls)].sort()
}

/** URL 一覧と各ファイルの内容から、成果物全体のバージョン文字列を作る */
export async function computeCacheVersion(distDir, urls) {
  const hash = createHash('sha256')
  for (const url of urls) {
    const rel = url.replace(/^\//, '')
    const filePath =
      url === '/'
        ? join(distDir, 'index.html')
        : url.endsWith('/')
          ? join(distDir, rel, 'index.html')
          : join(distDir, rel)
    const content = await readFile(filePath)
    hash.update(url)
    hash.update(createHash('sha256').update(content).digest('hex'))
  }
  return hash.digest('hex').slice(0, 12)
}

/** sw.js のソースにプレースホルダが残っていれば実値へ置き換えた文字列を返す */
export function renderServiceWorker(source, cacheVersion, urls) {
  if (!source.includes(CACHE_VERSION_PLACEHOLDER) || !source.includes(PRECACHE_URLS_PLACEHOLDER)) {
    throw new Error(
      'sw.js にプレースホルダ（__CACHE_VERSION__ / __PRECACHE_URLS__）が見つかりません。public/sw.js が既に置換済みか、プレースホルダが消えています。'
    )
  }
  return source
    .replaceAll(CACHE_VERSION_PLACEHOLDER, cacheVersion)
    .replaceAll(PRECACHE_URLS_PLACEHOLDER, JSON.stringify(urls))
}

export async function generatePrecacheManifest(distDir) {
  const urls = await collectPrecacheUrls(distDir)
  const cacheVersion = await computeCacheVersion(distDir, urls)
  const swPath = join(distDir, SW_FILENAME)
  const source = await readFile(swPath, 'utf8')
  await writeFile(swPath, renderServiceWorker(source, cacheVersion, urls))
  return { cacheVersion, urlCount: urls.length }
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]
if (isMain) {
  const distDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist')
  const { cacheVersion, urlCount } = await generatePrecacheManifest(distDir)
  console.log(`sw.js: cache version ${cacheVersion}, precache ${urlCount} urls`)
}
