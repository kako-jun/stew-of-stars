import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// 各テストの後にレンダリング結果を破棄し、テスト間の干渉を防ぐ
afterEach(() => {
  cleanup()
})
