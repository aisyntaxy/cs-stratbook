-- =====================================================================
-- CS Stratbook — stockage des clips de lineup (Medal, etc.)
-- À coller dans Supabase → SQL Editor → New query → Run
-- Relançable sans risque.
--
-- Bucket privé "lineups". Chemin des fichiers : <team_id>/<strat_id>/<fichier>
-- → seuls les membres de l'équipe peuvent lire / envoyer / supprimer.
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'lineups',
  'lineups',
  false,
  52428800, -- 50 Mo (limite du plan gratuit Supabase)
  array['video/mp4', 'video/webm', 'video/quicktime', 'image/png', 'image/jpeg', 'image/gif', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Le 1er dossier du chemin = l'id de l'équipe
drop policy if exists "lineups_select" on storage.objects;
create policy "lineups_select" on storage.objects for select to authenticated
  using (
    bucket_id = 'lineups'
    and exists (
      select 1 from public.team_members m
      where m.team_id::text = (storage.foldername(name))[1] and m.user_id = auth.uid()
    )
  );

drop policy if exists "lineups_insert" on storage.objects;
create policy "lineups_insert" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'lineups'
    and exists (
      select 1 from public.team_members m
      where m.team_id::text = (storage.foldername(name))[1] and m.user_id = auth.uid()
    )
  );

drop policy if exists "lineups_delete" on storage.objects;
create policy "lineups_delete" on storage.objects for delete to authenticated
  using (
    bucket_id = 'lineups'
    and exists (
      select 1 from public.team_members m
      where m.team_id::text = (storage.foldername(name))[1] and m.user_id = auth.uid()
    )
  );
