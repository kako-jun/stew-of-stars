// Stew of Stars の Service Worker（Issue #16。libra の sw.js と同じ設計）。
//
// ビルド成果物(index.html, JS, CSS, 画像, manifest, アイコン)を install 時にすべて
// precache し、2 回目の訪問からはオフラインでもアプリが開けるようにする。
// 下の 2 つの定数はビルド時に書き換わるプレースホルダ値を持つ(このファイルは public/
// 直下のソースで、実際に配信される dist/sw.js だけが置換後の値を持つ。
// scripts/generate-precache-manifest.mjs がビルド後の dist/ を走査して両方を埋め込む)。
// CACHE_VERSION は成果物（sitemap・robots.txt を除く）の内容ハッシュなので、
// 実アセットが変われば変わり、新しい版の SW が install → skipWaiting → activate で
// 即座に置き換わる（同一内容の再ビルドでは変わらない）。
const CACHE_NAME = 'stew-__CACHE_VERSION__'
const PRECACHE_URLS = __PRECACHE_URLS__
// install の作業場所を本名(CACHE_NAME)とは別の一時名にする。万が一新旧の SW で
// CACHE_NAME が同じ文字列になってしまっても、install 失敗時に稼働中の本名キャッシュを
// 削除してしまう事故を防ぐための保険。
const INSTALLING_CACHE_NAME = `${CACHE_NAME}-installing`

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const installingCache = await caches.open(INSTALLING_CACHE_NAME)
        // まず全 URL を取得して全件 response.ok を確認してから、まとめて cache.put する。
        // 1 件でも取得失敗(reject)/非 ok(4xx/5xx)があれば、この時点で cache.put を 1 件も
        // 行わずに throw して install 自体を失敗させる。install が失敗すればこの新しい
        // SW は有効化されず、既存の(直前まで正常だった)SW がそのまま動き続けるため、
        // 壊れた版に丸ごと入れ替わって白画面固定になることを防げる。
        // 全 URL で 1 つの AbortController を共有し、1 件目が失敗(タイムアウト含む)した
        // 時点で残り全部の fetch を abort する(all-or-nothing なので続ける意味が無い)。
        const abortController = new AbortController()
        const fetched = await Promise.all(
          PRECACHE_URLS.map(async (url) => {
            // 個々の fetch には 60 秒のタイムアウト(応答ヘッダが届くまで)を付け、繋がって
            // いるのに極端に遅い接続(lie-fi)で install が無期限に固まらないようにする
            const timer = setTimeout(() => abortController.abort(), 60000)
            try {
              const response = await fetch(url, { cache: 'reload', signal: abortController.signal })
              if (!response.ok) {
                throw new Error(`precache fetch failed: ${url} responded ${response.status}`)
              }
              return { url, response }
            } catch (error) {
              abortController.abort() // この URL の失敗確定。他の URL の取得も打ち切る
              throw error
            } finally {
              clearTimeout(timer)
            }
          })
        )
        await Promise.all(
          fetched.map(async ({ url, response }) => {
            // 配信側の設定次第では `/` 自体が何かにリダイレクトされる可能性があり、
            // redirected な Response をそのまま cache.put() すると、オフライン時に
            // それを返した際ブラウザが存在しないリダイレクト先を辿ろうとして失敗する。
            // redirected なら本文だけを取り出して素の 200 レスポンスに作り直してから保存する。
            // その際、元のヘッダの content-length / content-encoding は落とす: blob() で
            // 解凍済みの本文に圧縮時の長さ・符号化を名乗らせると、保存したレスポンスが壊れる
            const toStore = response.redirected
              ? await (async () => {
                  const headers = new Headers(response.headers)
                  headers.delete('content-length')
                  headers.delete('content-encoding')
                  return new Response(await response.blob(), {
                    status: response.status,
                    statusText: response.statusText,
                    headers,
                  })
                })()
              : response
            await installingCache.put(url, toStore)
          })
        )
        // 全件成功した。ここでようやく本名(CACHE_NAME)へコピーする(rename 相当)。
        // 一時名のまま作業していたので、ここまでの間 CACHE_NAME には一切触っていない
        const finalCache = await caches.open(CACHE_NAME)
        const installedRequests = await installingCache.keys()
        await Promise.all(
          installedRequests.map(async (request) => {
            const response = await installingCache.match(request)
            if (response) await finalCache.put(request, response)
          })
        )
        await caches.delete(INSTALLING_CACHE_NAME)
      } catch (error) {
        // 失敗時は一時名だけを消す。CACHE_NAME(稼働中かもしれない既存キャッシュ)には
        // 一度も書き込んでいないので、ここで消す必要も触る必要も無い
        await caches.delete(INSTALLING_CACHE_NAME)
        throw error
      }
      // 新しい版は待たせず即座に有効化する（ページ側の更新フローが reload を担う）
      await self.skipWaiting()
    })()
  )
})

self.addEventListener('activate', (event) => {
  // 稼働中の CACHE_NAME 以外(前の版・残骸の "-installing" を含む)をすべて削除してから
  // claim する。削除と claim を両方 waitUntil の中に入れ、activate の完了まで処理が
  // 保証されるようにする（claim が削除より先に走って旧キャッシュを掴む順序にもしない）
  event.waitUntil(
    (async () => {
      const names = await caches.keys()
      await Promise.all(
        names.filter((name) => name !== CACHE_NAME).map((name) => caches.delete(name))
      )
      await self.clients.claim()
    })()
  )
})

self.addEventListener('message', (event) => {
  // ページ側の更新フローが waiting 状態の SW を合図で有効化するための保険
  // (通常は install 時に自動で skipWaiting 済み)
  if (event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting()
  }
})

/**
 * ms 経過したら reject するタイムアウト付き fetch。lie-fi(繋がっているのに極端に遅い)対策。
 * タイムアウト時は AbortController で裏側の fetch 自体も打ち切る（放置すると接続を
 * 掴んだままになり、キャッシュへフォールバックした後も帯域を食い続けるため）。
 */
function fetchWithTimeout(request, timeoutMs) {
  return new Promise((resolve, reject) => {
    const controller = new AbortController()
    const timer = setTimeout(() => {
      controller.abort()
      reject(new Error('fetch timeout'))
    }, timeoutMs)
    fetch(request, { signal: controller.signal }).then(
      (response) => {
        clearTimeout(timer)
        resolve(response)
      },
      (error) => {
        clearTimeout(timer)
        reject(error)
      }
    )
  })
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  // blob:/data: や他オリジン(Google Fonts 等)は SW で握らない。ネットワークの生の
  // 成否に任せる(フォントが落ちても代替フォントで表示は続く)
  if (url.origin !== self.location.origin) return

  // Cache.match() は既定でレスポンスの Vary ヘッダを見て突き合わせる。配信サーバーが
  // 静的アセットに Vary を付けることがあり、precache 時と実際の参照で値が食い違うと
  // 実在するのにキャッシュミスして 503 になる。precache されたファイルは Vary で
  // 振り分ける必要が無いため、常に ignoreVary で見る
  const matchOptions = { ignoreVary: true }

  // ナビゲーション(URL 直入力・リロード等)は 3 秒タイムアウト付き network-first。
  // オフライン・タイムアウト・非 ok のときはキャッシュ済みの `/` へフォールバックする。
  // キャッシュが無い場合(初回アクセス等)は、3 秒で諦めずネットワークの応答を待つ
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME)
        const fallbackUrl = PRECACHE_URLS.includes(url.pathname) ? url.pathname : '/'
        const cached = await cache.match(fallbackUrl, matchOptions)
        if (!cached) return fetch(request)
        try {
          const response = await fetchWithTimeout(request, 3000)
          return response.ok ? response : cached
        } catch {
          return cached
        }
      })()
    )
    return
  }

  // 同一オリジンの GET: stale-while-revalidate。キャッシュがあれば即返し、裏で
  // ネットワークから更新する。オフライン時はキャッシュが無いと 503 を返す
  // (precache 済みなら通常発生しない)
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request, matchOptions)
      const network = fetch(request)
        .then((response) => {
          if (response.ok) cache.put(request, response.clone()).catch(() => {})
          return response
        })
        .catch(() => undefined)
      if (cached) {
        network.catch(() => {}) // 裏更新の失敗はオフライン時の通常状態なので無視する
        return cached
      }
      return (await network) ?? new Response('Offline', { status: 503 })
    })
  )
})
