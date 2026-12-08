-- NextGen Africa Finance — base de données des demandes reçues par le site
-- PostgreSQL (Supabase). À exécuter une fois dans l'éditeur SQL du projet Supabase.
--
-- Principe de sécurité : le site public (rôle « anon ») peut seulement DÉPOSER une demande.
-- Il ne peut ni lire, ni modifier, ni supprimer quoi que ce soit. L'équipe consulte les
-- demandes depuis le tableau de bord Supabase, ou via un compte connecté (rôle « authenticated »).

begin;

-- Objets possibles d'une demande : la même liste que le formulaire du site (src/config.ts)
create type public.objet_demande as enum ('formation', 'ia', 'entreprise', 'atelier', 'partenariat', 'autre');
create type public.statut_demande as enum ('nouveau', 'en_cours', 'traite', 'archive');

create table public.demandes (
  id            bigint generated always as identity primary key,
  recue_le      timestamptz not null default now(),
  nom           text not null,
  contact       text not null,
  objet         public.objet_demande not null,
  message       text not null default '',
  consentement  boolean not null,
  page_origine  text,
  statut        public.statut_demande not null default 'nouveau',
  note_interne  text,

  constraint demandes_nom_longueur      check (char_length(btrim(nom)) between 2 and 120),
  constraint demandes_contact_longueur  check (char_length(btrim(contact)) between 5 and 160),
  -- un téléphone (au moins 8 chiffres) ou une adresse e-mail
  constraint demandes_contact_format    check (contact ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or regexp_replace(contact, '\D', '', 'g') ~ '^\d{8,15}$'),
  constraint demandes_message_longueur  check (char_length(message) <= 4000),
  constraint demandes_consentement      check (consentement),
  constraint demandes_page_longueur     check (page_origine is null or char_length(page_origine) <= 200)
);

comment on table public.demandes is 'Demandes envoyées depuis le formulaire de contact du site (inscriptions aux alertes formation, entreprises, partenariats…).';
comment on column public.demandes.consentement is 'La personne a accepté que ses informations servent à lui répondre (obligatoire).';
comment on column public.demandes.note_interne is 'Suivi interne par l''équipe, jamais visible du public.';

create index demandes_recue_le_idx on public.demandes (recue_le desc);
create index demandes_statut_idx on public.demandes (statut) where statut in ('nouveau', 'en_cours');

-- ---------------------------------------------------------------------------
-- Protection contre les envois en rafale (robots) :
--  * pas plus de 3 demandes du même contact en 10 minutes ;
--  * pas plus de 60 demandes au total en 10 minutes.
-- La fonction s'exécute avec les droits de son propriétaire pour pouvoir compter
-- les demandes existantes, que le rôle « anon » ne peut pas lire.
-- ---------------------------------------------------------------------------
create function public.limiter_demandes() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.nom := btrim(new.nom);
  new.contact := btrim(new.contact);
  new.message := btrim(new.message);

  if (select count(*) from public.demandes d
      where d.contact = new.contact and d.recue_le > now() - interval '10 minutes') >= 3 then
    raise exception 'Trop de demandes envoyées récemment depuis ce contact.' using errcode = 'P0001';
  end if;

  if (select count(*) from public.demandes d where d.recue_le > now() - interval '10 minutes') >= 60 then
    raise exception 'Trop de demandes reçues en peu de temps, réessayez plus tard.' using errcode = 'P0001';
  end if;

  return new;
end;
$$;

revoke all on function public.limiter_demandes() from public, anon, authenticated;

create trigger demandes_limiter
  before insert on public.demandes
  for each row execute function public.limiter_demandes();

-- ---------------------------------------------------------------------------
-- Droits : on part de zéro, puis on donne le strict nécessaire.
-- ---------------------------------------------------------------------------
alter table public.demandes enable row level security;
alter table public.demandes force row level security;

revoke all on table public.demandes from public, anon, authenticated;

-- Le site public peut seulement insérer ces colonnes : il ne peut pas fixer
-- le statut, la date de réception ni la note interne.
grant insert (nom, contact, objet, message, consentement, page_origine) on table public.demandes to anon;

create policy "Le site public peut déposer une demande"
  on public.demandes for insert to anon
  with check (consentement and statut = 'nouveau' and note_interne is null);

-- L'équipe connectée (comptes créés dans Supabase Auth) lit et suit les demandes.
grant select, update (statut, note_interne) on table public.demandes to authenticated;

create policy "L'équipe lit les demandes"
  on public.demandes for select to authenticated using (true);

create policy "L'équipe met à jour le suivi"
  on public.demandes for update to authenticated using (true) with check (true);

-- ---------------------------------------------------------------------------
-- Conservation : suppression des demandes de plus de 24 mois (voir la politique
-- de confidentialité). À lancer à la main, ou chaque mois avec l'extension pg_cron :
--   select cron.schedule('purge-demandes', '0 3 1 * *', 'select public.purger_demandes()');
-- ---------------------------------------------------------------------------
create function public.purger_demandes() returns integer
language sql
security definer
set search_path = ''
as $$
  with supprimees as (
    delete from public.demandes where recue_le < now() - interval '24 months' returning 1
  )
  select count(*)::integer from supprimees;
$$;

revoke all on function public.purger_demandes() from public, anon, authenticated;

commit;
