-- NextGen Africa Finance — espace membre : comptes visiteurs et questions sur les formations.
-- À exécuter dans l'éditeur SQL de Supabase, après 20261128000000_demandes.sql.
--
-- Les visiteurs se connectent avec un lien reçu par e-mail (Supabase Auth). Chaque membre ne voit
-- que ses propres questions. Seuls les comptes inscrits dans la table « equipe » lisent toutes les
-- questions, y répondent et consultent les demandes de contact.

begin;

-- ---------------------------------------------------------------------------
-- Équipe NGAF : comptes autorisés à lire et traiter les demandes.
-- Pour ajouter un membre : insert into public.equipe (user_id) select id from auth.users where email = '...';
-- ---------------------------------------------------------------------------
create table public.equipe (
  user_id   uuid primary key references auth.users (id) on delete cascade,
  ajoute_le timestamptz not null default now()
);
alter table public.equipe enable row level security;
alter table public.equipe force row level security;
revoke all on table public.equipe from public, anon, authenticated;

create function public.est_equipe() returns boolean
language sql stable
security definer
set search_path = ''
as $$ select exists (select 1 from public.equipe where user_id = auth.uid()) $$;

revoke all on function public.est_equipe() from public, anon;
grant execute on function public.est_equipe() to authenticated;

-- ---------------------------------------------------------------------------
-- Correction : les demandes de contact étaient lisibles par tout compte connecté.
-- Avec des comptes visiteurs, l'accès est réservé à l'équipe.
-- ---------------------------------------------------------------------------
drop policy "L'équipe lit les demandes" on public.demandes;
drop policy "L'équipe met à jour le suivi" on public.demandes;

create policy "L'équipe lit les demandes"
  on public.demandes for select to authenticated using (public.est_equipe());

create policy "L'équipe met à jour le suivi"
  on public.demandes for update to authenticated using (public.est_equipe()) with check (public.est_equipe());

-- ---------------------------------------------------------------------------
-- Questions des membres sur les formations
-- ---------------------------------------------------------------------------
create table public.questions_formation (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  formation   text not null,
  question    text not null,
  reponse     text,
  repondu_le  timestamptz,
  cree_le     timestamptz not null default now(),

  -- mêmes identifiants que src/content/formations.json, plus « autre »
  constraint questions_formation_formation check (formation in ('decouverte', 'intermediaire', 'avance', 'ia-et-finance', 'autre')),
  constraint questions_formation_question check (char_length(btrim(question)) between 5 and 2000),
  constraint questions_formation_reponse check (reponse is null or char_length(reponse) <= 4000)
);

comment on table public.questions_formation is 'Questions posées par les membres connectés sur les formations ; l''équipe y répond.';

create index questions_formation_user_idx on public.questions_formation (user_id, cree_le desc);
create index questions_formation_sans_reponse_idx on public.questions_formation (cree_le) where reponse is null;

alter table public.questions_formation enable row level security;
alter table public.questions_formation force row level security;
revoke all on table public.questions_formation from public, anon, authenticated;

grant select on table public.questions_formation to authenticated;
grant insert (formation, question) on table public.questions_formation to authenticated;
grant update (reponse, repondu_le) on table public.questions_formation to authenticated;

create policy "Chacun voit ses questions, l'équipe voit tout"
  on public.questions_formation for select to authenticated
  using (user_id = auth.uid() or public.est_equipe());

create policy "Un membre pose ses propres questions"
  on public.questions_formation for insert to authenticated
  with check (user_id = auth.uid());

create policy "L'équipe répond"
  on public.questions_formation for update to authenticated
  using (public.est_equipe()) with check (public.est_equipe());

-- Pas plus de 10 questions par membre et par jour
create function public.limiter_questions_formation() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.question := btrim(new.question);
  if (select count(*) from public.questions_formation q
      where q.user_id = new.user_id and q.cree_le > now() - interval '1 day') >= 10 then
    raise exception 'Vous avez déjà posé 10 questions aujourd''hui. Réessayez demain.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function public.limiter_questions_formation() from public, anon, authenticated;

create trigger questions_formation_limiter
  before insert on public.questions_formation
  for each row execute function public.limiter_questions_formation();

commit;
