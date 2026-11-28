#!/usr/bin/env bash
# Vérifie les règles de sécurité de la base de données sur un PostgreSQL de test.
#
# Usage : DATABASE_URL=postgres://utilisateur@hote:port/postgres npm run test:db
# Il faut un compte administrateur : le script crée une base temporaire,
# y applique les migrations, lance les vérifications, puis la supprime.
set -euo pipefail

: "${DATABASE_URL:?Indiquez DATABASE_URL (compte administrateur PostgreSQL)}"
DIR="$(cd "$(dirname "$0")/.." && pwd)"
BASE="ngaf_test_$$"
ADMIN_URL="$DATABASE_URL"
TEST_URL="${DATABASE_URL%/*}/$BASE"

psql "$ADMIN_URL" -X -q -c "create database $BASE" >/dev/null
trap 'psql "$ADMIN_URL" -X -q -c "drop database if exists $BASE" >/dev/null' EXIT

run() { psql "$TEST_URL" -X -q -v ON_ERROR_STOP=1 -c "$1" 2>&1; }

# Rôles fournis par Supabase, recréés ici pour le test
run "do \$\$ begin
  if not exists (select from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end \$\$;" >/dev/null
run "grant usage on schema public to anon, authenticated;" >/dev/null

for f in "$DIR"/migrations/*.sql; do
  psql "$TEST_URL" -X -q -v ON_ERROR_STOP=1 -f "$f" >/dev/null
done

reussis=0; echecs=0
ok() {   # ok "description" "sql"
  if out=$(run "$2"); then reussis=$((reussis + 1)); echo "  ✓ $1"
  else echecs=$((echecs + 1)); echo "  ✗ $1"; echo "    $out"; fi
}
ko() {   # ko "description" "sql" "motif d'erreur attendu"
  if out=$(run "$2"); then echecs=$((echecs + 1)); echo "  ✗ $1 (accepté à tort)"
  elif grep -qiE "$3" <<<"$out"; then reussis=$((reussis + 1)); echo "  ✓ $1"
  else echecs=$((echecs + 1)); echo "  ✗ $1 (erreur inattendue)"; echo "    $out"; fi
}

INS="set role anon; insert into public.demandes (nom, contact, objet, message, consentement, page_origine)"

echo "Le site public (anon)"
ok "dépose une demande valide avec un e-mail" "$INS values ('Awa Ouédraogo', 'awa@example.org', 'formation', 'Bonjour', true, 'contact.html')"
ok "dépose une demande valide avec un téléphone" "$INS values ('  Issa Kaboré  ', ' +226 70 00 00 00 ', 'entreprise', '', true, null)"
ko "ne peut pas lire les demandes" "set role anon; select * from public.demandes" "permission denied"
ko "ne peut pas modifier une demande" "set role anon; update public.demandes set statut = 'traite'" "permission denied"
ko "ne peut pas supprimer une demande" "set role anon; delete from public.demandes" "permission denied"
ko "ne peut pas fixer le statut" "set role anon; insert into public.demandes (nom, contact, objet, consentement, statut) values ('Test', 'test@example.org', 'autre', true, 'traite')" "permission denied"
ko "ne peut pas écrire de note interne" "set role anon; insert into public.demandes (nom, contact, objet, consentement, note_interne) values ('Test', 'test@example.org', 'autre', true, 'x')" "permission denied"
ko "ne peut pas fixer la date de réception" "set role anon; insert into public.demandes (nom, contact, objet, consentement, recue_le) values ('Test', 'test@example.org', 'autre', true, now() - interval '3 years')" "permission denied"
ko "refuse une demande sans consentement" "$INS values ('Test Sans', 'sans@example.org', 'autre', '', false, null)" "demandes_consentement|row-level security"
ko "refuse un nom trop court" "$INS values ('A', 'court@example.org', 'autre', '', true, null)" "demandes_nom_longueur"
ko "refuse un contact invalide" "$INS values ('Test', 'pas un contact', 'autre', '', true, null)" "demandes_contact_format"
ko "refuse un objet inconnu" "$INS values ('Test', 'objet@example.org', 'spam', '', true, null)" "invalid input value for enum"
ko "refuse un message trop long" "$INS values ('Test', 'long@example.org', 'autre', repeat('x', 4001), true, null)" "demandes_message_longueur"
ko "ne peut pas lancer la purge" "set role anon; select public.purger_demandes()" "permission denied"

echo "Protection contre les envois en rafale"
ok "2e demande du même contact acceptée" "$INS values ('Awa Ouédraogo', 'awa@example.org', 'ia', '', true, null)"
ok "3e demande du même contact acceptée" "$INS values ('Awa Ouédraogo', 'awa@example.org', 'atelier', '', true, null)"
ko "4e demande du même contact en 10 minutes refusée" "$INS values ('Awa Ouédraogo', 'awa@example.org', 'autre', '', true, null)" "Trop de demandes"
ok "les espaces superflus sont retirés" "reset role; select 1 from public.demandes where nom = 'Issa Kaboré' and contact = '+226 70 00 00 00'"

echo "L'équipe connectée (authenticated)"
ok "lit les demandes" "set role authenticated; select count(*) from public.demandes"
ok "met à jour le suivi" "set role authenticated; update public.demandes set statut = 'en_cours', note_interne = 'Rappelé' where contact = 'awa@example.org'"
ko "ne peut pas modifier le contenu d'une demande" "set role authenticated; update public.demandes set message = 'modifié'" "permission denied"
ko "ne peut pas supprimer une demande" "set role authenticated; delete from public.demandes" "permission denied"

echo "Conservation"
ok "la purge supprime les demandes de plus de 24 mois" "reset role; alter table public.demandes disable trigger demandes_limiter; insert into public.demandes (nom, contact, objet, consentement, recue_le) values ('Ancien', 'ancien@example.org', 'autre', true, now() - interval '25 months'); do \$\$ begin if public.purger_demandes() <> 1 then raise exception 'purge incorrecte'; end if; end \$\$;"

echo
echo "$reussis vérifications réussies, $echecs en échec"
[ "$echecs" -eq 0 ]
