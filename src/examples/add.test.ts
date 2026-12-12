import { describe, expect, it } from 'vitest'
import { add } from './add'

describe('add（テスト環境の確認用）', () => {
  it('2つの数を足した結果を返す', () => {
    expect(add(1, 2)).toBe(3)
  })

  it('0同士の加算を検証する', () => {
    expect(add(0, 0)).toBe(0)
  })
})
