-- =====================================================================
-- CS Stratbook — schéma Supabase
-- À coller dans Supabase → SQL Editor → New query → Run
-- Peut être relancé sans risque (idempotent).
-- =====================================================================

-- ---------- Tables ----------------------------------------------------

create table if not exists public.teams (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 60),
  invite_code text not null unique default upper(substr(md5(random()::text), 1, 8)),
  created_by  uuid not null default auth.uid() references auth.users on delete cascade,
  created_at  timestamptz not null default now()
);

create table if not exists public.team_members (
  team_id   uuid not null references public.teams on delete cascade,
  user_id   uuid not null references auth.users on delete cascade,
  role      text not null default 'member' check (role in ('owner', 'member')),
  pseudo    text not null default '',
  joined_at timestamptz not null default now(),
  primary key (team_id, user_id)
);

create table if not exists public.strats (
  id          uuid primary key default gen_random_uuid(),
  team_id     uuid not null references public.teams on delete cascade,
  name        text not null default 'Nouvelle strat',
  map         text not null default 'de_dust2',
  side        text not null check (side in ('T', 'CT')),
  type        text not null default 'exec',
  description text not null default '',
  players     jsonb not null default '{}'::jsonb,
  elements    jsonb not null default '[]'::jsonb,
  created_by  uuid default auth.uid() references auth.users on delete set null,
  updated_by  uuid default auth.uid() references auth.users on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists strats_team_idx on public.strats (team_id, updated_at desc);
create index if not exists team_members_user_idx on public.team_members (user_id);

-- Met à jour updated_at / updated_by à chaque modification d'une strat
create or replace function public.touch_strat()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;

drop trigger if exists strats_touch on public.strats;
create trigger strats_touch before update on public.strats
  for each row execute function public.touch_strat();

-- ---------- Fonctions d'aide (sécurité) -------------------------------

-- Est-ce que l'utilisateur connecté fait partie de l'équipe ?
create or replace function public.is_team_member(t uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from team_members where team_id = t and user_id = auth.uid());
$$;

-- Est-ce que l'utilisateur connecté est propriétaire de l'équipe ?
create or replace function public.is_team_owner(t uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from team_members where team_id = t and user_id = auth.uid() and role = 'owner');
$$;

-- Créer une équipe (le créateur en devient owner)
create or replace function public.create_team(team_name text, my_pseudo text)
returns public.teams language plpgsql security definer set search_path = public as $$
declare t teams;
begin
  if auth.uid() is null then raise exception 'Non connecté'; end if;
  insert into teams (name, created_by) values (trim(team_name), auth.uid()) returning * into t;
  insert into team_members (team_id, user_id, role, pseudo) values (t.id, auth.uid(), 'owner', trim(my_pseudo));
  return t;
end $$;

-- Rejoindre une équipe avec son code d'invitation
create or replace function public.join_team(code text, my_pseudo text)
returns public.teams language plpgsql security definer set search_path = public as $$
declare t teams;
begin
  if auth.uid() is null then raise exception 'Non connecté'; end if;
  select * into t from teams where invite_code = upper(trim(code));
  if t.id is null then raise exception 'Code d''invitation invalide'; end if;
  insert into team_members (team_id, user_id, role, pseudo)
    values (t.id, auth.uid(), 'member', trim(my_pseudo))
    on conflict (team_id, user_id) do nothing;
  return t;
end $$;

-- Générer un nouveau code d'invitation (owner uniquement)
create or replace function public.regenerate_invite_code(t uuid)
returns text language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if not is_team_owner(t) then raise exception 'Réservé au propriétaire de l''équipe'; end if;
  c := upper(substr(md5(random()::text), 1, 8));
  update teams set invite_code = c where id = t;
  return c;
end $$;

-- ---------- Row Level Security ----------------------------------------

alter table public.teams        enable row level security;
alter table public.team_members enable row level security;
alter table public.strats       enable row level security;

-- teams : visible par les membres ; renommable / supprimable par l'owner.
-- La création passe par create_team().
drop policy if exists "teams_select" on public.teams;
create policy "teams_select" on public.teams for select to authenticated
  using (is_team_member(id));
drop policy if exists "teams_update" on public.teams;
create policy "teams_update" on public.teams for update to authenticated
  using (is_team_owner(id)) with check (is_team_owner(id));
drop policy if exists "teams_delete" on public.teams;
create policy "teams_delete" on public.teams for delete to authenticated
  using (is_team_owner(id));

-- team_members : on voit les membres de ses équipes ; on peut modifier son pseudo,
-- quitter l'équipe, et l'owner peut exclure. L'ajout passe par create_team()/join_team().
drop policy if exists "members_select" on public.team_members;
create policy "members_select" on public.team_members for select to authenticated
  using (is_team_member(team_id));
drop policy if exists "members_update_self" on public.team_members;
create policy "members_update_self" on public.team_members for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and role = (select m.role from public.team_members m where m.team_id = team_members.team_id and m.user_id = auth.uid()));
drop policy if exists "members_delete" on public.team_members;
create policy "members_delete" on public.team_members for delete to authenticated
  using (user_id = auth.uid() or is_team_owner(team_id));

-- strats : tout membre de l'équipe peut lire / créer / modifier / supprimer
drop policy if exists "strats_all" on public.strats;
create policy "strats_all" on public.strats for all to authenticated
  using (is_team_member(team_id)) with check (is_team_member(team_id));

-- Les fonctions sont appelables par les utilisateurs connectés uniquement
revoke execute on function public.create_team(text, text) from public, anon;
revoke execute on function public.join_team(text, text) from public, anon;
revoke execute on function public.regenerate_invite_code(uuid) from public, anon;
grant execute on function public.create_team(text, text) to authenticated;
grant execute on function public.join_team(text, text) to authenticated;
grant execute on function public.regenerate_invite_code(uuid) to authenticated;
