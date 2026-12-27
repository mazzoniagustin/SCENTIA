'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

import { requireUser } from '@/lib/auth/require-user'
import { limitAction } from '@/lib/rate-limit'
import { logWearToday, restoreStreak } from '@/lib/wear/data'

// Registra el perfume que la persona usa hoy. Las Server Actions son endpoints públicos: se valida todo
// en el servidor y el perfume debe estar en la colección de quien tiene la sesión.
export async function logWearAction(formData: FormData) {
  const user = await requireUser()
  if (!limitAction('wear', user.id, { limit: 10, windowMs: 60_000 }).ok) redirect('/?racha=limite#racha')
  const result = await logWearToday(user.id, formData.get('perfumeId'))

  revalidatePath('/')
  revalidatePath('/mi-coleccion')
  // El ancla (#racha) lleva a la tarjeta de la racha, donde se ve el mensaje de resultado (sin ella la página volvía arriba de todo).
  redirect(result.ok ? '/?racha=ok#racha' : '/?racha=error#racha')
}

// Usa un comodín para salvar la racha perdida. No recibe nada del cliente: el día, el mes y el cupo salen del servidor.
export async function restoreStreakAction() {
  const user = await requireUser()
  if (!limitAction('streak-restore', user.id, { limit: 5, windowMs: 60_000 }).ok) redirect('/?racha=limite#racha')
  const result = await restoreStreak(user.id)

  revalidatePath('/')
  revalidatePath('/mi-coleccion')
  redirect(
    result.ok
      ? '/?racha=restaurada#racha'
      : result.error === 'quota_exhausted'
        ? '/?racha=sin-cupo#racha'
        : '/?racha=no-restaurada#racha',
  )
}
