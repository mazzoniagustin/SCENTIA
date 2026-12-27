// Restaurar la racha ("comodín"). Lógica pura, sin base de datos ni red.
// La racha se pierde a las 00:00 (Buenos Aires) del día T si el día T-1 quedó sin registro. Desde ese momento hay
// 24 h —todo el día T— para cubrir T-1; pasado T ya no hay vuelta atrás. Cupo: 3 por mes calendario, contado en el
// mes en que se restaura. Se trabaja con claves de día, no con horas: no hay que guardar timestamps.
import { isDayKey, shiftDay } from './streak.ts'

export const RESTORE_MONTHLY_CAP = 3

export type RestoreReason = 'no_gap' | 'quota_exhausted'

export type RestoreOffer = {
  canRestore: boolean
  /** Por qué no se puede restaurar (solo si `canRestore` es false y hay una racha perdida que no se puede salvar). */
  reason: RestoreReason | null
  /** Día que se cubriría (ayer). */
  gapDay: string
  /** Largo de la racha que se perdió. */
  lostStreak: number
  /** Restauraciones que quedan este mes. */
  remaining: number
}

/** "YYYY-MM" de una clave de día. */
export function monthOf(day: string): string {
  return day.slice(0, 7)
}

export function getRestoreOffer({
  days,
  restoredDays = [],
  today,
  restoresThisMonth,
  cap = RESTORE_MONTHLY_CAP,
}: {
  days: readonly string[]
  restoredDays?: readonly string[]
  today: string
  /** Restauraciones ya usadas en el mes de `today`. */
  restoresThisMonth: number
  cap?: number
}): RestoreOffer {
  const remaining = Math.max(0, cap - restoresThisMonth)
  const gapDay = isDayKey(today) ? shiftDay(today, -1) : ''
  const none: RestoreOffer = { canRestore: false, reason: 'no_gap', gapDay, lostStreak: 0, remaining }
  if (!isDayKey(today)) return none

  const covered = new Set([...days, ...restoredDays].filter(isDayKey))
  // Hay una racha para salvar solo si ayer quedó vacío y anteayer sí tenía registro.
  if (covered.has(gapDay) || !covered.has(shiftDay(today, -2))) return none

  let lostStreak = 0
  for (let cursor = shiftDay(today, -2); covered.has(cursor); cursor = shiftDay(cursor, -1)) lostStreak += 1

  if (remaining === 0) return { ...none, reason: 'quota_exhausted', lostStreak }
  return { canRestore: true, reason: null, gapDay, lostStreak, remaining }
}
