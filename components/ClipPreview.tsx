"use client";

import { useEffect, useState } from "react";
import { getClipUrl, isVideoPath } from "@/lib/clips";

type Props = {
  clipPath: string;
  title: string;
  color: string;
};

// Petite preview du clip (en bas à gauche de la map) ; clic → plein écran
export default function ClipPreview({ clipPath, title, color }: Props) {
  const [loaded, setLoaded] = useState<{ path: string; url: string } | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    getClipUrl(clipPath)
      .then((url) => alive && setLoaded({ path: clipPath, url }))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [clipPath]);

  // Échap ferme le plein écran (sans désélectionner le stuff dans l'éditeur)
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open]);

  const url = loaded?.path === clipPath ? loaded.url : null;
  const video = isVideoPath(clipPath);

  const media = (big: boolean) =>
    !url ? (
      <div className="flex aspect-video w-full items-center justify-center text-xs text-muted">Chargement…</div>
    ) : video ? (
      <video
        key={`${url}-${big}`}
        className={big ? "max-h-[80vh] w-full rounded-xl bg-black" : "aspect-video w-full bg-black object-cover"}
        src={url}
        autoPlay
        loop
        muted={!big}
        playsInline
        controls={big}
      />
    ) : (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={url} alt={title} className={big ? "max-h-[80vh] w-full rounded-xl object-contain" : "aspect-video w-full object-cover"} />
    );

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        title="Voir en plein écran"
        className="group absolute bottom-3 left-3 z-10 w-[38%] max-w-72 overflow-hidden rounded-xl border-2 bg-ground shadow-2xl shadow-black/60 transition hover:scale-[1.02]"
        style={{ borderColor: color }}
      >
        {media(false)}
        <div className="flex items-center gap-2 bg-panel/95 px-2.5 py-1.5 text-left text-xs">
          <span className="min-w-0 flex-1 truncate font-semibold">{title}</span>
          <span className="text-muted group-hover:text-ink">⤢ Agrandir</span>
        </div>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-6 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        >
          <div className="w-full max-w-6xl space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">{title}</h2>
              <button
                onClick={() => setOpen(false)}
                className="rounded-lg border border-line bg-panel px-3 py-1.5 text-sm text-muted hover:text-ink"
              >
                Fermer · Échap
              </button>
            </div>
            {media(true)}
          </div>
        </div>
      )}
    </>
  );
}
