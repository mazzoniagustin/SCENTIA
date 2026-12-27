import Link from "next/link";

import { logWearAction, restoreStreakAction } from "@/app/actions/wear";
import type { StreakNotice } from "@/app/streak-notices";
import { PerfumeImage } from "@/app/perfumes/PerfumeImage";
import { StreakTop } from "@/app/StreakTop";
import { WearSubmit } from "@/app/WearSubmit";
import type { WearSummary } from "@/lib/wear/data";

type Option = { perfumeId: string; brand: string; name: string; imageUrl?: string | null };

const WEEKDAY_NAMES = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const WEEKDAY_INITIALS = ["D", "L", "M", "M", "J", "V", "S"];

const plural = (n: number, one: string, many: string) => `${n.toLocaleString("es-AR")} ${n === 1 ? one : many}`;

// Racha de uso: días seguidos registrando el perfume que usás. Con sesión se registra el de hoy; sin sesión es una invitación.
export function StreakCard({
  summary,
  options,
  collectionTotal = 0,
  notice,
}: {
  summary: WearSummary | null;
  options: Option[];
  /** Perfumes en la colección (de cualquier estado): para explicar por qué no hay nada que elegir. */
  collectionTotal?: number;
  notice?: StreakNotice;
}) {
  if (!summary) {
    return (
      <section className="streak-card" id="racha" aria-labelledby="streak-title">
        <div>
          <h2 id="streak-title">Un perfume por día, una racha que crece.</h2>
          <p className="streak-lead">
            Registrá qué perfume de tu colección usás cada día y sumá días seguidos.
          </p>
        </div>
        <Link className="button" href="/login">
          Ingresar para empezar
        </Link>
      </section>
    );
  }

  const { streak, today, recent, restore, top } = summary;
  return (
    <section className="streak-card" id="racha" aria-labelledby="streak-title" data-done={streak.loggedToday}>
      <div className="streak-figures">
        <p className="eyebrow" id="streak-title">
          Tu racha
        </p>
        <p className="streak-count">
          <span aria-hidden="true">{streak.current}</span>
          <span className="sr-only">{plural(streak.current, "día seguido", "días seguidos")}</span>
          <small aria-hidden="true">{streak.current === 1 ? "día" : "días"}</small>
        </p>
        {recent.length > 0 && (
          <ol className="streak-week" aria-label="Últimos 7 días">
            {recent.map((d) => (
              <li key={d.day} className="streak-day" data-logged={d.logged} data-restored={d.restored} data-today={d.isToday}>
                <span className="streak-dot" aria-hidden="true" />
                <span className="streak-day-initial" aria-hidden="true">
                  {WEEKDAY_INITIALS[d.weekday]}
                </span>
                <span className="sr-only">
                  {WEEKDAY_NAMES[d.weekday]} {Number(d.day.slice(8))}
                  {d.isToday ? " (hoy)" : ""}: {d.restored ? "racha restaurada con un comodín" : d.logged ? "usaste un perfume" : "sin registro"}
                </span>
              </li>
            ))}
          </ol>
        )}
        <p className="streak-lead">
          Mejor racha: {plural(streak.best, "día", "días")} · Total: {plural(streak.total, "día registrado", "días registrados")}
        </p>

        {restore.canRestore && (
          <form className="streak-restore" action={restoreStreakAction}>
            <div role="status">
              <p className="streak-restore-title">Perdiste tu racha de {plural(restore.lostStreak, "día", "días")}</p>
              <p className="streak-restore-hint">
                Tenés hasta las 23:59 para recuperarla. Te {restore.remaining === 1 ? "queda" : "quedan"}{" "}
                {plural(restore.remaining, "comodín", "comodines")} este mes.
              </p>
            </div>
            <WearSubmit label="Recuperar mi racha" />
          </form>
        )}
        {!restore.canRestore && restore.reason === "quota_exhausted" && (
          <p className="streak-lead" role="status">
            Perdiste tu racha de {plural(restore.lostStreak, "día", "días")} y ya usaste los 3 comodines de este mes: no se puede recuperar.
          </p>
        )}

        <StreakTop month={top.month} year={top.year} />
      </div>

      <div className="streak-today">
        {notice === "ok" && (
          <p className="notice" role="status">
            ¡Listo! Registramos tu perfume de hoy.
          </p>
        )}
        {notice === "restaurada" && (
          <p className="notice" role="status">
            ¡Racha recuperada! Registrá tu perfume de hoy para que siga creciendo.
          </p>
        )}
        {notice === "sin-cupo" && (
          <p className="error-message" role="alert">
            Ya usaste los 3 comodines de este mes.
          </p>
        )}
        {notice === "no-restaurada" && (
          <p className="error-message" role="alert">
            No se pudo recuperar la racha: ya pasó el plazo o ya estaba recuperada.
          </p>
        )}
        {notice === "limite" && (
          <p className="error-message" role="alert">
            Registraste muchos perfumes seguidos. Esperá un minuto y volvé a intentar.
          </p>
        )}
        {notice === "error" && (
          <p className="error-message" role="alert">
            No pudimos registrar ese perfume. Tiene que estar en tu colección como “Lo tengo” o “Tengo un decant”.
          </p>
        )}

        {today && (
          <p className="streak-done">
            Hoy usás <strong>{today.name}</strong>{today.brand.trim() && <span> de {today.brand.trim()}</span>}.
          </p>
        )}

        {options.length === 0 ? (
          collectionTotal === 0 ? (
            <p className="streak-lead">
              Tu colección está vacía. Guardá un perfume desde el <Link href="/perfumes">catálogo</Link> con el estado “Lo tengo” o “Tengo un
              decant” y vas a poder registrarlo acá.
            </p>
          ) : (
            <p className="streak-lead">
              Tenés {collectionTotal} {collectionTotal === 1 ? "perfume" : "perfumes"} en tu colección, pero ninguno figura como “Lo tengo” o
              “Tengo un decant”. Cambiá el estado en <Link href="/mi-coleccion">Mi colección</Link> para poder registrarlo.
            </p>
          )
        ) : (
          <form className="streak-form" action={logWearAction}>
            <fieldset className="wear-picker">
              <legend>{today ? "Cambiar el perfume de hoy" : "¿Qué perfume usás hoy?"}</legend>
              <div className="wear-options">
                {options.map((o) => (
                  <label key={o.perfumeId} className="wear-option">
                    <input
                      className="sr-only"
                      type="radio"
                      name="perfumeId"
                      value={o.perfumeId}
                      defaultChecked={today?.perfumeId === o.perfumeId}
                      required
                    />
                    <PerfumeImage name={o.name} brand={o.brand} imageUrl={o.imageUrl} size="thumb" />
                    <span className="wear-option-text">
                      {o.brand && <small>{o.brand}</small>}
                      <span>{o.name}</span>
                    </span>
                    <span className="wear-option-mark" aria-hidden="true" />
                  </label>
                ))}
              </div>
            </fieldset>
            <WearSubmit label={today ? "Actualizar" : "Registrar hoy"} />
          </form>
        )}
      </div>
    </section>
  );
}
