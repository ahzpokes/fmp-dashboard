---
name: nhost-etl-safety
description: >-
  Checklist de sécurité et de vérification pour l'ETL Python et la base Nhost (`daily_acc_data`).
  À activer lors de toute modification, exécution ou débogage de `scripts/fetch_data_bdd.py`,
  `scripts/backup.py`, `scripts/restore_delays_from_json.py`, `.github/workflows/update-data-bdd.yml`
  ou lors d'un backfill / restauration de données dans Nhost.
---

# Nhost ETL Safety Checklist

Procédure obligatoire pour éviter l'écrasement des délais historiques et les erreurs d'environnement sur `dashboard_V2`.

## 1. Environnement & Secrets
- Toujours utiliser l'environnement virtuel : `./.venv/Scripts/python.exe`.
- Vérifier que `NHOST_DB_URL` est une vraie chaîne de connexion PostgreSQL (jamais un placeholder contenant `...`).
- Ne jamais committer ni logger de secrets ou d'URLs PostgreSQL réelles.

## 2. Règle d'or anti-écrasement des délais
- Le fichier `ACC_ATFM_Delay.xlsx` peut ne pas couvrir le début d'année (ex. janvier–février) alors que le fichier des vols les contient.
- Dans `scripts/fetch_data_bdd.py` :
  - `build_rows` doit séparer `rows_with_delays` et `rows_flights_only`.
  - Les lignes sans données de délai doivent utiliser `UPSERT_SQL_NOMINAL_FLIGHTS_ONLY` / `UPSERT_SQL_DEGRADED_J1_FLIGHTS_ONLY` afin de ne jamais remettre les colonnes `delay_*` à `0`.
- Dans `scripts/backup.py` :
  - Privilégier les restaurations ciblées avec `--from-date`, `--to-date` et `--delays-only`.
  - Maintenir la protection `CASE WHEN` non-nulle et le calcul d'année ISO (`isocalendar()[0]`).

## 3. Vérifications obligatoires après intervention
1. **Syntaxe Python** :
   ```bash
   ./.venv/Scripts/python.exe -m py_compile scripts/fetch_data_bdd.py scripts/backup.py
   ```
2. **Contrôle en lecture sur Hasura GraphQL** (`https://hjsvawbaeqyjrdwmaole.hasura.eu-central-1.nhost.run/v1/graphql`) :
   - Les dates récentes sont présentes avec un `updated_at` frais.
   - Les mois de début d'année (ex. janv.–févr. sur `REIMS ACC`) conservent des sommes de délais non nulles.

## 4. Synchronisation de branche Git
- Le workflow planifié `.github/workflows/update-data-bdd.yml` s'exécute sur `main`.
- Si `scripts/fetch_data_bdd.py` est modifié sur une branche feature (`design`, `test`), rappeler explicitement de reporter le correctif sur `main` pour qu'il soit actif lors des prochains runs GitHub Actions.
