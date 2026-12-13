#!/usr/bin/env python3
"""
Script de migration ponctuelle 2025 → daily_acc_data (Nhost PostgreSQL).

Crée les lignes `year = 2025` à partir des colonnes `flights_prev_year` et
`delay_total_prev_year` stockées sur les lignes `year = 2026`.
Les 4 colonnes de causes restent à 0 (détail non fourni par Eurocontrol pour 2025).

Idempotent : peut être exécuté en test dès décembre 2026 puis relancé une fois
début janvier 2027 pour compléter les derniers jours de décembre.

Usage :
  python scripts/migrate_2025.py --dry-run
  python scripts/migrate_2025.py
"""

import argparse
import os
import sys
from datetime import timedelta

import psycopg2
from psycopg2.extras import execute_values

NHOST_DB_URL = os.environ.get("NHOST_DB_URL")

FETCH_2026_SQL = """
    SELECT
        date,
        acc_code,
        acc_short,
        flights_prev_year,
        delay_total_prev_year
    FROM daily_acc_data
    WHERE year = 2026
    ORDER BY acc_code ASC, date ASC
"""

UPSERT_2025_SQL = """
    INSERT INTO daily_acc_data (
        date, year, week, day_of_week,
        acc_code, acc_short,
        flights, flights_prev_year,
        delay_capacity_staffing, delay_weather,
        delay_other, delay_disruption,
        delay_total, delay_total_prev_year
    ) VALUES %s
    ON CONFLICT (date, acc_code) DO UPDATE SET
        year = EXCLUDED.year,
        week = EXCLUDED.week,
        day_of_week = EXCLUDED.day_of_week,
        acc_short = EXCLUDED.acc_short,
        flights = EXCLUDED.flights,
        delay_total = EXCLUDED.delay_total,
        updated_at = NOW()
"""


def build_2025_rows(source_rows: list[tuple]) -> tuple[list[tuple], dict]:
    """
    Convertit les lignes 2026 en lignes 2025 via décalage ISO exact (-364 jours).
    Ignore les jours dont l'année ISO cible n'est pas 2025 (ex. semaine 53 de 2026)
    et les lignes vides (0 vol et 0 délai).
    """
    target_rows: list[tuple] = []
    seen_keys: set[tuple] = set()
    skipped_non_2025 = 0
    skipped_empty = 0
    accs: set[str] = set()

    for row_date, acc_code, acc_short, flights_prev, delay_total_prev in source_rows:
        flights_val = int(flights_prev or 0)
        delay_val = int(delay_total_prev or 0)

        if flights_val == 0 and delay_val == 0:
            skipped_empty += 1
            continue

        date_2025 = row_date - timedelta(days=364)
        iso_2025 = date_2025.isocalendar()
        if iso_2025.year != 2025:
            skipped_non_2025 += 1
            continue

        key = (date_2025, acc_code)
        if key in seen_keys:
            continue
        seen_keys.add(key)

        accs.add(acc_code)
        target_rows.append((
            date_2025,            # date
            2025,                 # year
            int(iso_2025.week),   # week
            date_2025.weekday(),  # day_of_week (Lundi=0 .. Dimanche=6)
            acc_code,             # acc_code
            acc_short,            # acc_short
            flights_val,          # flights
            0,                    # flights_prev_year
            0,                    # delay_capacity_staffing
            0,                    # delay_weather
            0,                    # delay_other
            0,                    # delay_disruption
            delay_val,            # delay_total
            0,                    # delay_total_prev_year
        ))

    dates = [r[0] for r in target_rows]
    stats = {
        "source_count": len(source_rows),
        "target_count": len(target_rows),
        "skipped_non_2025": skipped_non_2025,
        "skipped_empty": skipped_empty,
        "acc_count": len(accs),
        "min_date": min(dates) if dates else None,
        "max_date": max(dates) if dates else None,
    }
    return target_rows, stats


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Migre les données 2025 (vols et délai total) depuis les colonnes prev_year de 2026."
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Simule la migration sans écrire dans Nhost.",
    )
    args = parser.parse_args()

    if not NHOST_DB_URL:
        print("❌ Variable d'environnement NHOST_DB_URL manquante.")
        sys.exit(1)

    print("🔌 Connexion à Nhost...")
    conn = psycopg2.connect(NHOST_DB_URL)
    try:
        with conn.cursor() as cur:
            cur.execute(FETCH_2026_SQL)
            source_rows = cur.fetchall()

        target_rows, stats = build_2025_rows(source_rows)
        print(f"   📊 Lignes 2026 lues          : {stats['source_count']:,}")
        print(f"   ✅ Lignes 2025 générées      : {stats['target_count']:,}")
        print(f"   🏢 ACC couverts              : {stats['acc_count']}")
        print(f"   📅 Plage de dates 2025       : {stats['min_date']} → {stats['max_date']}")
        print(f"   ⏭️  Ignorées (hors ISO 2025) : {stats['skipped_non_2025']}")
        print(f"   ⏭️  Ignorées (0 vol & délai) : {stats['skipped_empty']}")

        if args.dry_run:
            print("\n🧪 Mode --dry-run : aucune écriture effectuée.")
            return

        if not target_rows:
            print("\n⚠️  Aucune ligne à insérer.")
            return

        with conn.cursor() as cur:
            execute_values(cur, UPSERT_2025_SQL, target_rows, page_size=500)
        conn.commit()
        print(f"\n💾 {len(target_rows):,} lignes 2025 insérées / mises à jour dans Nhost.")
    except Exception as exc:
        conn.rollback()
        print(f"❌ Erreur lors de la migration : {exc}")
        raise
    finally:
        conn.close()


if __name__ == "__main__":
    main()
