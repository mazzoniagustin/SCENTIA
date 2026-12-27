"use client";

import { useState } from "react";

import type { TopPerfumeInfo } from "@/lib/wear/data";

// Perfume más usado del mes o del año. Los dos vienen calculados del servidor, así que cambiar de período es instantáneo.
export function StreakTop({ month, year }: { month: TopPerfumeInfo | null; year: TopPerfumeInfo | null }) {
  const [showYear, setShowYear] = useState(false);
  const top = showYear ? year : month;

  return (
    <div className="streak-top">
      <div className="streak-top-head">
        <p className="eyebrow">Tu más usado</p>
        <div className="streak-top-toggle" role="group" aria-label="Período del perfume más usado">
          <button type="button" aria-pressed={!showYear} onClick={() => setShowYear(false)}>
            Mes
          </button>
          <button type="button" aria-pressed={showYear} onClick={() => setShowYear(true)}>
            Año
          </button>
        </div>
      </div>
      <div aria-live="polite">
        {top ? (
          <>
            <p className="streak-top-name">{top.name}</p>
            <p className="streak-top-meta">
              {top.brand.trim() && `${top.brand.trim()} · `}
              {top.count.toLocaleString("es-AR")} {top.count === 1 ? "día" : "días"}
            </p>
          </>
        ) : (
          <p className="streak-top-meta">Todavía no registraste ningún perfume {showYear ? "este año" : "este mes"}.</p>
        )}
      </div>
    </div>
  );
}
