// Perfume más usado en un período (mes "YYYY-MM" o año "YYYY"). Lógica pura.

export type WearRow = { day: string; perfumeId: string }

export type TopPerfume = {
  perfumeId: string
  count: number
  /** Otros perfumes con la misma cantidad de usos (empate). */
  tiedWith: string[]
}

/**
 * Cuenta los usos cuyo día empieza con `prefix`. En un empate gana el uso más reciente; si siguen empatados,
 * el `perfumeId` menor, para que el resultado sea estable. Devuelve null si no hubo usos.
 */
export function topPerfume(rows: readonly WearRow[], prefix: string): TopPerfume | null {
  const stats = new Map<string, { count: number; last: string }>()
  for (const { day, perfumeId } of rows) {
    if (!day.startsWith(prefix)) continue
    const s = stats.get(perfumeId) ?? { count: 0, last: '' }
    s.count += 1
    if (day > s.last) s.last = day
    stats.set(perfumeId, s)
  }
  const ranked = [...stats.entries()].sort(
    ([idA, a], [idB, b]) => b.count - a.count || (a.last < b.last ? 1 : a.last > b.last ? -1 : 0) || (idA < idB ? -1 : 1),
  )
  if (ranked.length === 0) return null
  const [perfumeId, top] = ranked[0]
  return { perfumeId, count: top.count, tiedWith: ranked.slice(1).filter(([, s]) => s.count === top.count).map(([id]) => id) }
}
