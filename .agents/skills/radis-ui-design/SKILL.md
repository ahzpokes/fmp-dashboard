---
name: radis-ui-design
description: >-
  Repères du design system Stitch Operational et checklist qualité UI pour RADIS FMP.
  À activer lors de toute conception, modification, stylisation ou revue de composants dans
  `src/components/`, `src/tokens.css`, `src/index.css`, `tailwind.config.js` ou `screens/`.
---

# RADIS UI Design Checklist

Guide opérationnel pour garder une interface cohérente (desktop & mobile, clair & sombre) sans casser les invariants visuels de RADIS FMP.

## 1. Design System (Stitch Operational)
Utiliser en priorité les variables CSS définies dans `src/tokens.css` (éviter les couleurs hex en dur lorsqu'un token existe).

- **Mode clair (`:root`)** :
  - Fond page : `--bg-page` (`#F6FBF5`) · Carte : `--bg-card` (`#FFFFFF`)
  - Accent principal : `--brand-primary` (`#005D42`) · Négatif : `--status-negative` (`#BE0037`)
  - Bordure : `--border-color` (`#BDC9C1`)
- **Mode sombre (`html.dark`)** :
  - Fond page : `--bg-page` (`#101412`) · Carte : `--bg-card` (`#141917`)
  - Accent principal : `--brand-primary` (`#7BD8B1`) · Bordure : `--border-color` (`#3E4943`)
- **Typographie & surfaces** :
  - Titres / KPI : `--font-display` (`Space Grotesk`)
  - Corps de texte : `--font-sans` (`Plus Jakarta Sans`)
  - Chiffres tabulaires / codes : `--font-mono` (`JetBrains Mono`)
  - Icônes : `Material Symbols Outlined`
  - Surfaces plates avec bordures `1px` (`--shadow-card: none`).

## 2. Invariants visuels à contrôler avant de terminer
- `index.html` : `#loading-screen`, `/logo_chargement.svg?v=2` et timer `4000ms` intacts.
- `src/components/Header.tsx` : `<RadisLogo />` et wordmark SVG `RADIS` (`Arial Black, Helvetica, sans-serif`, `var(--radis-text-fill)`).
- `src/components/View3.tsx` : 4 causes réelles uniquement (`--cause-capacity`, `--cause-weather`, `--cause-other`, `--cause-disruption`) + toggle `Mensuel | Hebdo`. Aucune sous-partition fictive `C` vs `S`.
- `src/components/View4.tsx` : boutons `S-1 (sem. préc.)` et `N-1 (an. préc.)` (`S-1` / `N-1` sur `< sm`).
- `src/components/View6.tsx` : `--heat-empty` gris très foncé avec `.heatmap-cell:disabled { opacity: 1; }`, entrée de légende unique `"Donnée absente"`.

## 3. Responsive, Mobile (`< sm`) & Thèmes
- Barre d'onglets basse (`src/components/Tabs.tsx`) avec `env(safe-area-inset-bottom)`.
- Vérifier l'absence de débordement horizontal entre `360px` et `390px` ; privilégier les badges/libellés compacts sous `sm`.
- Vérifier les contrastes en mode clair **et** en mode sombre (`html.dark`).

## 4. Validation
Lancer :
```bash
npm run build
```
S'assurer que le build se termine sans erreur TypeScript ni Vite.
