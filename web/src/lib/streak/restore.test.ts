import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { getRestoreOffer, monthOf, RESTORE_MONTHLY_CAP } from './restore.ts'
import { summarizeStreak, lastDays } from './streak.ts'

const offer = (days: string[], today: string, used = 0, restoredDays: string[] = []) =>
  getRestoreOffer({ days, restoredDays, today, restoresThisMonth: used })

describe('getRestoreOffer', () => {
  it('ofrece restaurar si ayer quedó vacío y anteayer tenía registro', () => {
    const o = offer(['2026-12-05', '2026-12-06', '2026-12-07'], '2026-12-09')
    assert.equal(o.canRestore, true)
    assert.equal(o.gapDay, '2026-12-08')
    assert.equal(o.lostStreak, 3)
    assert.equal(o.remaining, 3)
  })
  it('no ofrece nada si la racha sigue viva', () => {
    assert.equal(offer(['2026-12-07', '2026-12-08'], '2026-12-09').canRestore, false)
    assert.equal(offer(['2026-12-07', '2026-12-08'], '2026-12-09').reason, 'no_gap')
  })
  it('la ventana se cierra al terminar el día: con dos días vacíos ya no se puede', () => {
    const o = offer(['2026-12-05', '2026-12-06'], '2026-12-09')
    assert.equal(o.canRestore, false)
    assert.equal(offer(['2026-12-06', '2026-12-07'], '2026-12-10').canRestore, false)
  })
  it('sin ningún registro no hay nada que salvar', () => {
    assert.equal(offer([], '2026-12-09').canRestore, false)
  })
  it('agotado el cupo mensual no se puede', () => {
    const o = offer(['2026-12-07'], '2026-12-09', RESTORE_MONTHLY_CAP)
    assert.equal(o.canRestore, false)
    assert.equal(o.reason, 'quota_exhausted')
    assert.equal(o.remaining, 0)
  })
  it('descuenta lo ya usado del cupo', () => {
    assert.equal(offer(['2026-12-07'], '2026-12-09', 2).remaining, 1)
  })
  it('cruza el cambio de mes y de año', () => {
    assert.equal(offer(['2026-12-30'], '2027-01-01').gapDay, '2026-12-31')
    assert.equal(offer(['2026-12-30'], '2027-01-01').canRestore, true)
    assert.equal(offer(['2028-02-28'], '2028-03-01').gapDay, '2028-02-29')
  })
  it('un día ya restaurado no se vuelve a ofrecer', () => {
    assert.equal(offer(['2026-12-07'], '2026-12-09', 1, ['2026-12-08']).canRestore, false)
  })
  it('ignora fechas inválidas', () => {
    assert.equal(offer(['2026-12-07'], 'hoy').canRestore, false)
  })
})

describe('monthOf', () => {
  it('devuelve YYYY-MM', () => assert.equal(monthOf('2026-12-09'), '2026-12'))
})

describe('summarizeStreak con días restaurados', () => {
  it('une las rachas y suma al total', () => {
    const days = ['2026-12-05', '2026-12-06', '2026-12-07', '2026-12-09']
    assert.equal(summarizeStreak(days, '2026-12-09').current, 1)
    const s = summarizeStreak(days, '2026-12-09', ['2026-12-08'])
    assert.equal(s.current, 5)
    assert.equal(s.best, 5)
    assert.equal(s.total, 5)
  })
  it('mantiene la racha viva si se restaura y todavía no se registró hoy', () => {
    const s = summarizeStreak(['2026-12-07'], '2026-12-09', ['2026-12-08'])
    assert.equal(s.current, 2)
    assert.equal(s.loggedToday, false)
  })
})

describe('lastDays con días restaurados', () => {
  it('marca el día restaurado como cubierto', () => {
    const dots = lastDays(['2026-12-07'], '2026-12-09', 3, ['2026-12-08'])
    assert.deepEqual(dots.map((d) => [d.logged, d.restored]), [[true, false], [true, true], [false, false]])
  })
})
