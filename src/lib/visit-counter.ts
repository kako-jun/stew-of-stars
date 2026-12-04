export const VISIT_COUNTER_URL =
  'https://api.nostalgic.llll-ll.com/visit?action=increment&id=stew-afbebb5a&format=text'

/**
 * 訪問カウンタを 1 増やし、表示用の文字列（桁区切り）を返す。
 * 取得失敗・非数字のときは null（カウンタはオプショナルなので表示しない）。
 */
export async function fetchVisitCount(fetchFn: typeof fetch = fetch): Promise<string | null> {
  try {
    const response = await fetchFn(VISIT_COUNTER_URL, { cache: 'no-store' })
    if (!response.ok) return null
    const count = (await response.text()).trim()
    if (!/^\d+$/.test(count)) return null
    return Number(count).toLocaleString()
  } catch {
    return null
  }
}

/** #visit-counter に件数を出す。失敗時は hidden のまま。 */
export async function showVisitCounter(doc: Document = document): Promise<void> {
  const count = await fetchVisitCount()
  if (count === null) return
  const countEl = doc.getElementById('visit-count')
  const wrapper = doc.getElementById('visit-counter')
  if (!countEl || !wrapper) return
  countEl.textContent = count
  wrapper.hidden = false
}
