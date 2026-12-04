import { existsSync, readFileSync } from 'node:fs'
import { mkdtemp, readFile, rm, writeFile, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
// @ts-expect-error .mjs の型定義は無い（実行時には存在する）
import {
  collectPrecacheUrls,
  computeCacheVersion,
  generatePrecacheManifest,
  isPrecacheExcluded,
  renderServiceWorker,
  toPrecacheUrl,
} from '../../scripts/generate-precache-manifest.mjs'

const root = process.cwd()

interface WebAppManifest {
  name: string
  short_name: string
  description?: string
  theme_color: string
  background_color: string
  display: string
  start_url: string
  scope: string
  icons: Array<{ src: string; sizes: string; type: string; purpose?: string }>
  related_applications?: Array<{ platform: string; url: string; id?: string }>
  prefer_related_applications?: boolean
}

const manifest = JSON.parse(
  readFileSync(join(root, 'public/manifest.webmanifest'), 'utf8')
) as WebAppManifest

describe('manifest.webmanifest', () => {
  it('サイトの実タイトルと色で standalone の PWA として定義されている', () => {
    expect(manifest.name).toBe('Stew of Stars | 四柱推命で運命を占う')
    expect(manifest.short_name).toBe('Stew of Stars')
    expect(manifest.display).toBe('standalone')
    expect(manifest.start_url).toBe('/')
    expect(manifest.scope).toBe('/')
    // index.astro の theme-color と一致させる
    expect(manifest.theme_color).toBe('#1D135B')
    // 地色は夜空側の最暗色（global.css の --night-950）
    expect(manifest.background_color).toBe('#0D0B26')
  })

  it('related_applications に自分自身（webapp）を宣言し、getInstalledRelatedApps で検出可能にしている（S-3）', () => {
    // Chrome は manifest に宣言されたアプリしか返さないため、この自己宣言が無いと
    // install.ts の getInstalledRelatedApps 補完が本番で一切発火しない
    expect(manifest.related_applications).toEqual([
      { platform: 'webapp', url: '/manifest.webmanifest', id: '/' },
    ])
    // ストア版への誘導ではないので prefer_related_applications は付けない
    expect(manifest.prefer_related_applications).not.toBe(true)
  })

  it('アイコンは #14 の実ファイルを 192 / 512 で参照している', () => {
    const bySize = new Map(manifest.icons.map((icon) => [icon.sizes, icon]))
    expect(bySize.get('192x192')?.src).toBe('/icons/icon-192.png')
    expect(bySize.get('512x512')?.src).toBe('/icons/icon-512.png')
    for (const icon of manifest.icons) {
      expect(icon.type).toBe('image/png')
      expect(existsSync(join(root, 'public', icon.src)), icon.src).toBe(true)
    }
  })

  it('index.astro が manifest を読み、theme-color が一致している', () => {
    const astro = readFileSync(join(root, 'src/pages/index.astro'), 'utf8')
    expect(astro).toContain('<link rel="manifest" href="/manifest.webmanifest" />')
    expect(astro).toContain('<meta name="theme-color" content="#1D135B" />')
    // beforeinstallprompt の先行キャプチャと PWA 配線が入っている
    expect(astro).toContain('__stewInstallPromptEvent')
    expect(astro).toContain('initPwa')
  })
})

describe('public/sw.js', () => {
  const sw = readFileSync(join(root, 'public/sw.js'), 'utf8')

  it('プレースホルダを持ち、ビルド時に precache 一覧とバージョンが埋まる前提になっている', () => {
    expect(sw).toContain('__CACHE_VERSION__')
    expect(sw).toContain('__PRECACHE_URLS__')
  })

  it('自動更新の要（skipWaiting / clients.claim / SKIP_WAITING 応答）が入っている', () => {
    expect(sw).toContain('skipWaiting()')
    expect(sw).toContain('clients.claim()')
    expect(sw).toContain("'SKIP_WAITING'")
  })
})

describe('generate-precache-manifest', () => {
  it('toPrecacheUrl は index.html をディレクトリ URL に寄せる', () => {
    expect(toPrecacheUrl('index.html')).toBe('/')
    expect(toPrecacheUrl('foo/index.html')).toBe('/foo/')
    expect(toPrecacheUrl('icons/icon-192.png')).toBe('/icons/icon-192.png')
  })

  let distDir: string
  beforeAll(async () => {
    distDir = await mkdtemp(join(tmpdir(), 'stew-dist-'))
    await writeFile(join(distDir, 'index.html'), '<html>top</html>')
    await mkdir(join(distDir, 'assets'), { recursive: true })
    await writeFile(join(distDir, 'assets/app.js'), 'console.log(1)')
    // 実ビルドの dist に常にある、precache／版数から外すべきファイル群
    await writeFile(join(distDir, 'robots.txt'), 'User-agent: *\n')
    await writeFile(
      join(distDir, 'sitemap-index.xml'),
      '<sitemapindex><sitemap><lastmod>2026-01-01T00:00:00.000Z</lastmod></sitemap></sitemapindex>'
    )
    await writeFile(
      join(distDir, 'sitemap-0.xml'),
      '<urlset><url><lastmod>2026-01-01T00:00:00.000Z</lastmod></url></urlset>'
    )
    await writeFile(
      join(distDir, 'sw.js'),
      "const CACHE_NAME = 'stew-__CACHE_VERSION__'\nconst PRECACHE_URLS = __PRECACHE_URLS__\n"
    )
  })
  afterAll(async () => {
    await rm(distDir, { recursive: true, force: true })
  })

  it('collectPrecacheUrls は sw.js 自身を除き、/ を含む', async () => {
    const urls = await collectPrecacheUrls(distDir)
    expect(urls).toEqual(['/', '/assets/app.js'])
  })

  it('sitemap の XML と robots.txt は precache 一覧からも版数からも外れる（S-1）', async () => {
    expect(isPrecacheExcluded('robots.txt')).toBe(true)
    expect(isPrecacheExcluded('sitemap.xml')).toBe(true)
    expect(isPrecacheExcluded('sitemap-index.xml')).toBe(true)
    expect(isPrecacheExcluded('sitemap-0.xml')).toBe(true)
    expect(isPrecacheExcluded('index.html')).toBe(false)
    expect(isPrecacheExcluded('assets/app.js')).toBe(false)

    const urls = await collectPrecacheUrls(distDir)
    expect(urls).not.toContain('/robots.txt')
    expect(urls).not.toContain('/sitemap-index.xml')
    expect(urls).not.toContain('/sitemap-0.xml')

    // sitemap はビルド時刻（<lastmod>）を含む。内容が変わっても版数は変わらない
    // （同一ソースの再ビルドで全ユーザーが更新を踏まないための要）
    const v1 = await computeCacheVersion(distDir, urls)
    await writeFile(
      join(distDir, 'sitemap-0.xml'),
      '<urlset><url><lastmod>2026-12-31T23:59:59.000Z</lastmod></url></urlset>'
    )
    await writeFile(join(distDir, 'robots.txt'), 'User-agent: *\nDisallow:\n')
    expect(await computeCacheVersion(distDir, urls)).toBe(v1)
  })

  it('computeCacheVersion は内容が変われば変わる', async () => {
    const urls = await collectPrecacheUrls(distDir)
    const v1 = await computeCacheVersion(distDir, urls)
    await writeFile(join(distDir, 'assets/app.js'), 'console.log(2)')
    const v2 = await computeCacheVersion(distDir, urls)
    expect(v1).not.toBe(v2)
    await writeFile(join(distDir, 'assets/app.js'), 'console.log(1)')
    expect(await computeCacheVersion(distDir, urls)).toBe(v1)
  })

  it('renderServiceWorker はプレースホルダを残さず置換し、欠けていれば例外にする', () => {
    const rendered = renderServiceWorker(
      "const C = 'stew-__CACHE_VERSION__'; const U = __PRECACHE_URLS__",
      'abc123',
      ['/']
    )
    expect(rendered).toContain("const C = 'stew-abc123'")
    expect(rendered).toContain('const U = ["/"]')
    expect(() => renderServiceWorker('no placeholders', 'x', [])).toThrow()
  })

  it('generatePrecacheManifest は dist/sw.js を置換済みに書き換える', async () => {
    const { cacheVersion, urlCount } = await generatePrecacheManifest(distDir)
    expect(urlCount).toBe(2)
    const written = await readFile(join(distDir, 'sw.js'), 'utf8')
    expect(written).toContain(`stew-${cacheVersion}`)
    expect(written).toContain('"/assets/app.js"')
    expect(written).not.toContain('__CACHE_VERSION__')
    expect(written).not.toContain('__PRECACHE_URLS__')
  })
})
