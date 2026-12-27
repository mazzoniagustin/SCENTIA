import { prisma } from '@/lib/prisma'
import { displayImageUrls } from '@/lib/private-perfumes/storage'
import { isValidPerfumeId } from '@/lib/collection/validation'
import { dayKey } from '@/lib/daily/daily'
import { lastDays, summarizeStreak, type DayDot, type StreakSummary } from '@/lib/streak/streak'
import { getRestoreOffer, monthOf, type RestoreOffer } from '@/lib/streak/restore'
import { topPerfume } from '@/lib/streak/usage'

// Registro diario de uso y racha. Todo parte del userId de la sesión del servidor, nunca de uno del cliente.
// Solo se puede registrar el día en curso (hora de Buenos Aires) y perfumes de la propia colección que se usan:
// los que se tienen (OWNED) o se tienen en decant (DECANT). Las muestras probadas (SAMPLED) no cuentan para la racha.

export const WEARABLE_STATUSES = ['OWNED', 'DECANT'] as const

export type WearToday = { perfumeId: string; brand: string; name: string }

export type TopPerfumeInfo = {
  brand: string
  name: string
  /** Días en que se usó en el período. */
  count: number
  /** Otros perfumes con los mismos usos (empate). */
  tiedWith: Array<{ brand: string; name: string }>
}

export type WearSummary = {
  streak: StreakSummary
  /** Si se puede salvar una racha perdida y cuántos comodines quedan este mes. */
  restore: RestoreOffer
  /** Perfume más usado este mes y este año (null si todavía no hay usos). */
  top: { month: TopPerfumeInfo | null; year: TopPerfumeInfo | null }
  /** "YYYY-MM" y "YYYY" a los que se refiere `top`. */
  period: { month: string; year: string }
  /** Últimos 7 días (hasta hoy) y si hubo registro en cada uno. */
  recent: DayDot[]
  today: WearToday | null
  day: string
}

export async function getWearSummary(userId: string, now: Date = new Date()): Promise<WearSummary> {
  const day = dayKey(now)
  const month = monthOf(day)
  const year = day.slice(0, 4)
  const [logs, restores, todayLog] = await Promise.all([
    prisma.wearLog.findMany({ where: { userId }, select: { day: true, perfumeId: true } }),
    prisma.streakRestore.findMany({ where: { userId }, select: { day: true, month: true } }),
    prisma.wearLog.findUnique({
      where: { userId_day: { userId, day } },
      select: { perfume: { select: { id: true, brand: true, name: true } } },
    }),
  ])
  const days = logs.map((l) => l.day)
  const restoredDays = restores.map((r) => r.day)
  const [topMonth, topYear] = await Promise.all([
    describeTop(topPerfume(logs, month)),
    describeTop(topPerfume(logs, year)),
  ])
  return {
    streak: summarizeStreak(days, day, restoredDays),
    restore: getRestoreOffer({ days, restoredDays, today: day, restoresThisMonth: restores.filter((r) => r.month === month).length }),
    top: { month: topMonth, year: topYear },
    period: { month, year },
    recent: lastDays(days, day, 7, restoredDays),
    today: todayLog ? { perfumeId: todayLog.perfume.id, brand: todayLog.perfume.brand, name: todayLog.perfume.name } : null,
    day,
  }
}

async function describeTop(top: ReturnType<typeof topPerfume>): Promise<TopPerfumeInfo | null> {
  if (!top) return null
  const ids = [top.perfumeId, ...top.tiedWith]
  const perfumes = await prisma.perfume.findMany({ where: { id: { in: ids } }, select: { id: true, brand: true, name: true } })
  const byId = new Map(perfumes.map((p) => [p.id, p]))
  const main = byId.get(top.perfumeId)
  if (!main) return null
  return {
    brand: main.brand,
    name: main.name,
    count: top.count,
    tiedWith: top.tiedWith.flatMap((id) => {
      const p = byId.get(id)
      return p ? [{ brand: p.brand, name: p.name }] : []
    }),
  }
}

/** Perfumes de la colección que se pueden registrar como "uso de hoy". */
export async function getWearOptions(userId: string): Promise<Array<{ perfumeId: string; brand: string; name: string; imageUrl: string | null }>> {
  const rows = await prisma.userCollection.findMany({
    where: { userId, status: { in: [...WEARABLE_STATUSES] } },
    select: { perfume: { select: { id: true, status: true, brand: true, name: true, imageUrl: true } } },
    orderBy: [{ perfume: { brand: 'asc' } }, { perfume: { name: 'asc' } }],
  })
  const images = await displayImageUrls(rows.map((r) => r.perfume))
  return rows.map((r, i) => ({ perfumeId: r.perfume.id, brand: r.perfume.brand, name: r.perfume.name, imageUrl: images[i] }))
}

/** Cuántos perfumes tiene la persona en su colección y cuántos se pueden registrar como uso de hoy. */
export async function getCollectionOverview(userId: string): Promise<{ total: number; wearable: number }> {
  const [total, wearable] = await Promise.all([
    prisma.userCollection.count({ where: { userId } }),
    prisma.userCollection.count({ where: { userId, status: { in: [...WEARABLE_STATUSES] } } }),
  ])
  return { total, wearable }
}

export type LogWearResult = { ok: true } | { ok: false; error: 'invalid' | 'not_in_collection' }

/** Registra (o cambia) el perfume de hoy. Un perfume por día. */
export async function logWearToday(userId: string, perfumeId: unknown, now: Date = new Date()): Promise<LogWearResult> {
  if (!isValidPerfumeId(perfumeId)) return { ok: false, error: 'invalid' }

  const owned = await prisma.userCollection.findUnique({
    where: { userId_perfumeId: { userId, perfumeId } },
    select: { status: true },
  })
  if (!owned || !(WEARABLE_STATUSES as readonly string[]).includes(owned.status)) {
    return { ok: false, error: 'not_in_collection' }
  }

  const day = dayKey(now)
  await prisma.wearLog.upsert({
    where: { userId_day: { userId, day } },
    create: { userId, day, perfumeId },
    update: { perfumeId },
  })
  return { ok: true }
}

export type RestoreStreakResult =
  | { ok: true }
  | { ok: false; error: 'unavailable' | 'quota_exhausted' | 'already_restored' }

/**
 * Usa un comodín para cubrir ayer y salvar la racha. Todo se decide en el servidor con su reloj (nada del cliente).
 * La fila de la persona se bloquea para que dos pedidos a la vez (doble clic, dos pestañas) no gasten el cupo dos veces;
 * la clave primaria (userId, day) es la red de seguridad.
 */
export async function restoreStreak(userId: string, now: Date = new Date()): Promise<RestoreStreakResult> {
  const today = dayKey(now)
  const month = monthOf(today)
  try {
    return await prisma.$transaction(async (tx): Promise<RestoreStreakResult> => {
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`
      const [logs, restores] = await Promise.all([
        tx.wearLog.findMany({ where: { userId }, select: { day: true } }),
        tx.streakRestore.findMany({ where: { userId }, select: { day: true, month: true } }),
      ])
      const offer = getRestoreOffer({
        days: logs.map((l) => l.day),
        restoredDays: restores.map((r) => r.day),
        today,
        restoresThisMonth: restores.filter((r) => r.month === month).length,
      })
      if (!offer.canRestore) return { ok: false, error: offer.reason === 'quota_exhausted' ? 'quota_exhausted' : 'unavailable' }
      await tx.streakRestore.create({ data: { userId, day: offer.gapDay, month } })
      return { ok: true }
    })
  } catch (error) {
    if ((error as { code?: string }).code === 'P2002') return { ok: false, error: 'already_restored' }
    throw error
  }
}
