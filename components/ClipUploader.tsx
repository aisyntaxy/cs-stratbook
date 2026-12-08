"use client";

import { useEffect, useRef, useState } from "react";
import { ACCEPTED, deleteClips, getClipUrl, isVideoPath, uploadClip } from "@/lib/clips";

type Props = {
  clipPath?: string;
  teamId: string;
  stratId: string;
  onChange: (path: string | undefined) => void;
};

// Zone d'upload d'un clip (Medal…) : glisser-déposer ou clic, puis lecture directe
export default function ClipUploader({ clipPath, teamId, stratId, onChange }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [loaded, setLoaded] = useState<{ path: string; url: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  // Récupère un lien de lecture (signé, temporaire) pour le clip
  useEffect(() => {
    if (!clipPath) return;
    let alive = true;
    getClipUrl(clipPath)
      .then((url) => alive && setLoaded({ path: clipPath, url }))
      .catch((e: Error) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [clipPath]);

  const url = loaded && loaded.path === clipPath ? loaded.url : null;

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const path = await uploadClip(teamId, stratId, file);
      const old = clipPath;
      onChange(path);
      if (old) deleteClips([old]);
    } catch (e) {
      setError((e as Error).message);
    }
    setUploading(false);
  }

  const picker = (
    <input
      ref={inputRef}
      type="file"
      accept={ACCEPTED}
      className="hidden"
      onChange={(e) => {
        handleFile(e.target.files?.[0]);
        e.target.value = "";
      }}
    />
  );

  if (clipPath) {
    return (
      <div className="space-y-2">
        {picker}
        <div className="overflow-hidden rounded-xl border border-line bg-ground">
          {!url ? (
            <div className="flex aspect-video items-center justify-center text-xs text-muted">Chargement du clip…</div>
          ) : isVideoPath(clipPath) ? (
            <video key={url} className="aspect-video w-full bg-black" src={url} controls loop muted autoPlay playsInline />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="w-full" src={url} alt="Lineup" />
          )}
        </div>
        <div className="flex gap-1">
          <button
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
            className="flex-1 rounded-lg border border-line px-2 py-1.5 text-sm text-muted hover:text-ink disabled:opacity-50"
          >
            {uploading ? "Envoi…" : "Remplacer"}
          </button>
          <button
            onClick={() => {
              deleteClips([clipPath]);
              onChange(undefined);
            }}
            className="rounded-lg border border-line px-3 text-sm text-muted hover:border-danger hover:text-danger"
          >
            Retirer
          </button>
        </div>
        {error && <p className="text-xs text-danger">{error}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {picker}
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          handleFile(e.dataTransfer.files?.[0]);
        }}
        disabled={uploading}
        className={`flex w-full flex-col items-center gap-1 rounded-xl border-2 border-dashed px-3 py-5 text-center transition ${
          dragOver ? "border-accent bg-accent-soft" : "border-line-strong hover:border-accent hover:bg-raised"
        }`}
      >
        <span className="text-2xl">{uploading ? "⏳" : "🎬"}</span>
        <span className="text-sm font-semibold">
          {uploading ? "Envoi du clip…" : "Glisse ton clip ici ou clique"}
        </span>
        <span className="text-xs text-muted">Clip Medal .mp4 (ou image) · 50 Mo max</span>
      </button>
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
