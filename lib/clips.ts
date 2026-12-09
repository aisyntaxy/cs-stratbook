// Clips de lineup (vidéos Medal, images…) stockés dans Supabase Storage, bucket privé "lineups"
import { createClient } from "./supabase/client";

const BUCKET = "lineups";
export const MAX_CLIP_BYTES = 50 * 1024 * 1024; // 50 Mo
export const ACCEPTED = "video/mp4,video/webm,video/quicktime,image/png,image/jpeg,image/gif,image/webp";

export function isVideoPath(path: string) {
  return /\.(mp4|webm|mov)$/i.test(path);
}

export async function uploadClip(teamId: string, stratId: string, file: File): Promise<string> {
  if (file.size > MAX_CLIP_BYTES) {
    const mo = (file.size / 1024 / 1024).toFixed(0);
    throw new Error(`Clip trop lourd (${mo} Mo, max 50 Mo). Coupe-le dans Medal pour garder juste le lancer.`);
  }
  if (!ACCEPTED.split(",").includes(file.type)) {
    throw new Error("Format non supporté. Utilise un .mp4, .webm, .mov ou une image.");
  }
  const ext = (file.name.split(".").pop() ?? "mp4").toLowerCase();
  const path = `${teamId}/${stratId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await createClient().storage.from(BUCKET).upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  if (error) throw new Error(error.message.includes("Bucket not found")
    ? "Stockage pas encore configuré : lance supabase/02-storage-lineups.sql dans le projet Supabase de CS Stratbook (pas celui de stock-boutique)."
    : error.message);
  return path;
}

// Les liens signés expirent : on les garde en mémoire 50 min
const cache = new Map<string, { url: string; expires: number }>();

export async function getClipUrl(path: string): Promise<string> {
  const hit = cache.get(path);
  if (hit && hit.expires > Date.now()) return hit.url;
  const { data, error } = await createClient().storage.from(BUCKET).createSignedUrl(path, 3600);
  if (error || !data) throw new Error(error?.message ?? "Clip introuvable");
  cache.set(path, { url: data.signedUrl, expires: Date.now() + 50 * 60 * 1000 });
  return data.signedUrl;
}

// Supprime tous les clips d'une strat (quand la strat est supprimée)
export async function deleteStratClips(teamId: string, stratId: string) {
  const folder = `${teamId}/${stratId}`;
  const { data } = await createClient().storage.from(BUCKET).list(folder, { limit: 1000 });
  await deleteClips((data ?? []).map((f) => `${folder}/${f.name}`));
}

export async function deleteClips(paths: string[]) {
  if (!paths.length) return;
  paths.forEach((p) => cache.delete(p));
  // silencieux : un fichier orphelin n'est pas grave
  await createClient().storage.from(BUCKET).remove(paths);
}

// Copie les clips d'une strat vers une autre (duplication) : renvoie ancien chemin → nouveau chemin.
// Un clip qui n'a pas pu être copié est simplement retiré de la copie.
export async function copyClips(paths: string[], teamId: string, stratId: string) {
  const storage = createClient().storage.from(BUCKET);
  const moved = new Map<string, string>();
  await Promise.all(
    paths.map(async (from) => {
      const ext = from.split(".").pop() ?? "mp4";
      const to = `${teamId}/${stratId}/${crypto.randomUUID()}.${ext}`;
      const { error } = await storage.copy(from, to);
      if (!error) moved.set(from, to);
    }),
  );
  return moved;
}
