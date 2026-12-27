// Avisos de resultado de la tarjeta de la racha (parámetro `racha` de la portada).
export const STREAK_NOTICES = ["ok", "error", "limite", "restaurada", "sin-cupo", "no-restaurada"] as const;
export type StreakNotice = (typeof STREAK_NOTICES)[number];
