import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { topPerfume } from './usage.ts'

const rows = [
  { day: '2026-11-30', perfumeId: 'a' },
  { day: '2026-12-01', perfumeId: 'b' },
  { day: '2026-12-02', perfumeId: 'a' },
  { day: '2026-12-03', perfumeId: 'a' },
  { day: '2026-12-04', perfumeId: 'b' },
]

describe('topPerfume', () => {
  it('en empate gana el uso más reciente y avisa con quién empata', () => {
    assert.deepEqual(topPerfume(rows, '2026-12'), { perfumeId: 'b', count: 2, tiedWith: ['a'] })
  })
  it('sin empate devuelve el más usado', () => {
    assert.deepEqual(topPerfume(rows, '2026'), { perfumeId: 'a', count: 3, tiedWith: [] })
  })
  it('sin usos devuelve null', () => {
    assert.equal(topPerfume(rows, '2025'), null)
    assert.equal(topPerfume([], '2026-12'), null)
  })
})
