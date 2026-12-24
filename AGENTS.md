# AGENTS.md — RADIS FMP (`dashboard_V2`)

## 1. Projet & Stack
- **Produit** : RADIS FMP — tableau de bord trafic aérien & délais ATFM (Eurocontrol / DSNA, Reims ACC par défaut).
- **Frontend** : React 18, Vite 5, Tailwind CSS 3, Recharts 2, `vite-plugin-pwa`.
- **Backend / Données** : Nhost Hasura GraphQL (table `daily_acc_data`), scripts ETL Python dans `scripts/`.

## 2. Commandes & Environnement (Windows / Git Bash)
- **Frontend** : `npm run dev`, `npm run build`, `npm run preview`.
- **Python** : toujours utiliser `./.venv/Scripts/python.exe` (le `python` système ne dispose pas de `pandas` ni de `psycopg2`).
- **Shell & Recherche CLI** : privilégier **Git Bash** (syntaxe bash, chemins en `/`, `grep` / `find`) pour les commandes proposées à l'utilisateur ; `rg` n'est pas installé.

## 3. Méthode de travail
- Répondre en **français** de façon concise.
- Si l'utilisateur écrit « ne code pas » ou pose une question ouverte, ne modifier aucun fichier.
- **Tâches triviales** (typo, libellé, ajustement isolé évident, commit/push demandé) : exécuter directement sans cérémonie.
- **Tâches non triviales** (nouvelle vue, refonte UI, modif multi-fichiers, changement de logique métier, schéma ou ETL) — appliquer automatiquement :
  1. **Clarifier avant de coder** : si un choix produit/UI/data est ambigu, poser 2–4 questions courtes en mode lecture seule et attendre la réponse avant d'éditer.
  2. **Mini-plan avant édition** : présenter brièvement les fichiers touchés, les tranches vérifiables et la vérification prévue avant de modifier le code (sauf si l'utilisateur a déjà validé le détail).
  3. **Capitaliser les leçons** : après une correction explicite de l'utilisateur ou la résolution d'un bug récurrent, proposer en fin de réponse d'ajouter la règle dans `AGENTS.md` ou dans le skill concerné (ne jamais modifier sans accord).
- Après toute modification frontend, lancer `npm run build` pour vérifier la compilation TypeScript et le bundle Vite.

## 4. Invariants UI & Métier RADIS (ne jamais casser)
- **Écran de chargement 4s** : conserver `#loading-screen`, `/logo_chargement.svg?v=2` et le timer `4000ms` dans `index.html`.
- **Identité RADIS** : conserver `<RadisLogo />` (`/logo.svg?v=2`) et le wordmark SVG `RADIS` avec sa police (`Arial Black, Helvetica, sans-serif`, `var(--radis-text-fill)`) dans `src/components/Header.tsx`.
- **Causes de délai (`src/components/View3.tsx`)** : garder exactement les 4 groupes réels Eurocontrol / Nhost (`delay_capacity_staffing`, `delay_weather`, `delay_disruption`, `delay_other`). Ne jamais inventer de sous-partition `C` vs `S`. Conserver le toggle `Mensuel | Hebdo`.
- **Focus hebdo (`src/components/View4.tsx`)** : conserver les libellés `S-1 (sem. préc.)` et `N-1 (an. préc.)` (format court `S-1` / `N-1` sous `sm`).
- **Heatmap (`src/components/View6.tsx`)** : afficher l'année ISO complète (`52`/`53` semaines), cellules sans données en gris très foncé (`--heat-empty` avec `.heatmap-cell:disabled { opacity: 1; }` dans `src/index.css`), et une seule entrée de légende `"Donnée absente"`.
- **KPIs & `updated_at`** : cumuls en mode journalier YTD (`computeDailyAnnualKPIs` dans `src/utils/dataHelpers.ts`, utilisé par `KPIGlobal.tsx` et `View5.tsx`) ; horodatage de mise à jour dérivé du `max(updated_at)` retourné par `src/data/dataSource.ts`.

## 5. Garde-fous Data & Git
- Les workflows GitHub Actions (`.github/workflows/update-data-bdd.yml`) s'exécutent sur `main` : tout correctif critique dans `scripts/fetch_data_bdd.py` doit être reporté sur `main` pour prendre effet sur les runs planifiés.
- Ne jamais écraser les colonnes `delay_*` par `0` pour les dates absentes du fichier `ACC_ATFM_Delay.xlsx`.
- Ne jamais committer de secrets ni d'URLs de base de données (`.env`, chaînes `postgresql://` réelles).

## 6. Skills locaux disponibles
- `.agents/skills/nhost-etl-safety/SKILL.md` : à charger pour toute intervention sur `scripts/` ou l'ingestion Nhost (`daily_acc_data`).
- `.agents/skills/radis-ui-design/SKILL.md` : à charger pour toute intervention UI, style, responsive ou design system Stitch.
