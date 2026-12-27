// Test de integración contra la base real: comprueba restoreStreak y lo que agrega prisma/sql/2026-12-09-streak-restore.sql
// (CHECK de formato, clave primaria, borrado en cascada). Crea un usuario y un perfume de prueba y los elimina al final.
// No se corre con el resto de los tests: necesita DATABASE_URL y el SQL ya aplicado.
//   npx tsx --conditions=react-server --test scripts/streak-restore.test.ts
import { config } from 'dotenv'
import path from 'path'
config({ path: path.resolve(process.cwd(), '.env.local'), quiet: true })

import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { prisma } from '../src/lib/prisma'
import { restoreStreak } from '../src/lib/wear/data'

const skip = !process.env.DATABASE_URL && 'sin DATABASE_URL'
const stamp = Date.now()
// Mediodía en Buenos Aires (UTC-3, sin horario de verano) del día indicado.
const at = (day: string) => new Date(`${day}T15:00:00Z`)

let userId: string
let perfumeId: string

const log = (day: string) => prisma.wearLog.create({ data: { userId, day, perfumeId } })
const reset = async () => {
  await prisma.streakRestore.deleteMany({ where: { userId } })
  await prisma.wearLog.deleteMany({ where: { userId } })
}

describe('restoreStreak', { skip }, () => {
  before(async () => {
    userId = (await prisma.user.create({ data: { email: `sr-${stamp}@example.test` }, select: { id: true } })).id
    perfumeId = (await prisma.perfume.create({ data: { brand: 'Test', name: `sr-${stamp}`, gender: 'unisex', status: 'DRAFT' }, select: { id: true } })).id
  })
  after(async () => {
    await prisma.user.delete({ where: { id: userId } }).catch(() => {})
    await prisma.perfume.delete({ where: { id: perfumeId } }).catch(() => {})
    await prisma.$disconnect()
  })

  it('restaura ayer cuando la racha se perdió y rechaza la segunda vez', async () => {
    await reset()
    await log('2026-12-06'); await log('2026-12-07')
    assert.deepEqual(await restoreStreak(userId, at('2026-12-09')), { ok: true })
    assert.deepEqual(await prisma.streakRestore.findMany({ where: { userId }, select: { day: true, month: true } }), [{ day: '2026-12-08', month: '2026-12' }])
    assert.equal((await restoreStreak(userId, at('2026-12-09'))).ok, false)
  })

  it('no restaura si pasó más de un día o no había racha', async () => {
    await reset()
    assert.deepEqual(await restoreStreak(userId, at('2026-12-09')), { ok: false, error: 'unavailable' })
    await log('2026-12-05')
    assert.deepEqual(await restoreStreak(userId, at('2026-12-09')), { ok: false, error: 'unavailable' })
  })

  it('permite 3 por mes y rechaza la cuarta; el mes siguiente tiene cupo nuevo', async () => {
    await reset()
    for (const [logged, today] of [['2026-12-02', '2026-12-04'], ['2026-12-09', '2026-12-11'], ['2026-12-16', '2026-12-18']]) {
      await log(logged)
      assert.equal((await restoreStreak(userId, at(today))).ok, true)
    }
    await log('2026-12-23')
    assert.deepEqual(await restoreStreak(userId, at('2026-12-25')), { ok: false, error: 'quota_exhausted' })
    await log('2026-12-31')
    assert.equal((await restoreStreak(userId, at('2027-01-02'))).ok, true)
  })

  it('dos pedidos simultáneos: solo uno gana', async () => {
    await reset()
    await log('2026-12-06')
    const results = await Promise.all([restoreStreak(userId, at('2026-12-08')), restoreStreak(userId, at('2026-12-08'))])
    assert.equal(results.filter((r) => r.ok).length, 1)
    assert.equal(await prisma.streakRestore.count({ where: { userId } }), 1)
  })

  it('la base rechaza formatos inválidos y se borra con la cuenta', async () => {
    await reset()
    await assert.rejects(prisma.streakRestore.create({ data: { userId, day: '9/12/2026', month: '2026-12' } }))
    await assert.rejects(prisma.streakRestore.create({ data: { userId, day: '2026-12-08', month: '2026-12-08' } }))
    await prisma.streakRestore.create({ data: { userId, day: '2026-12-08', month: '2026-12' } })
    await prisma.user.delete({ where: { id: userId } })
    assert.equal(await prisma.streakRestore.count({ where: { userId } }), 0)
  })
})
