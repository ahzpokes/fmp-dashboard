# Creativity Scratchpad — RADIS FMP Dashboard

## Locked
- Product: RADIS — Tableau de bord FMP (Flow Management Position) EUROCONTROL / DSNA, vue active REIMS ACC, Semaine 50 (07/12 - 13/12), Cumul annuel 2026.
- Priority: Lisibilité opérationnelle rapide (scan immédiat des signaux critiques et tendances).
- First screen: Synthèse Globale (vue actuelle).
- Devices: Desktop (1280px) et Mobile (390px).
- Language: Français (données et UI), notice légale EUROCONTROL en pied de page.
- Polarity: Light mode (comme le site de référence).
- Required data & tabs: Sélecteur ACC (REIMS ACC), mise à jour (16/12/2026 14:00:07), badge Semaine 50, 4 KPI annuels (Statut S50/52, Nombre de Vols 1 058 463 / +1.01%, Délai Total 1 246 642 min / -8.39%, Délai Moyen / Vol 1.18 min / -9.31%), 6 onglets (Synthèse Globale, Comparaison 2026 vs 2025, Analyse des Causes, Focus Hebdomadaire, Calendrier, DSNA), graphique Écart de Délai Moyen/Vol semaine par semaine (31 meilleures / 19 moins bonnes / 62%), Points Clés + Causes (Capacity 67%, Weather 25%, Other 7%, Disruption 1%).

## Open
- Direction visuelle (palette, typographie, forme) et hiérarchie de lecture opérationnelle pour rendre le scan plus rapide que le site actuel.
- Cliché à éviter : cartes blanches uniformes sur fond gris pâle sans hiérarchie entre l'alerte S50 (+389.6%) et la tendance annuelle positive (-9.31%).

## Options

### Color
- Palette A (0.30): Surface `#F7F9FA`, Primary `#0F5257` (deep aviation teal), Accent `#D97706` (amber alert/week badge).
- Palette B (0.25): Surface `#F8FAFC`, Primary `#1D4ED8` (cobalt ATC blue), Accent `#0D9488` (teal signal).
- Palette C (0.15): Surface `#FAF8F5`, Primary `#B45309` (warm ochre), Accent `#0F766E` (deep cyan-green).
- Palette D (0.15): Surface `#F6FAF7`, Primary `#047857` (emerald control), Accent `#E11D48` (crimson alert).
- Palette E (0.15): Surface `#FAF7F8`, Primary `#9F1239` (burgundy-rose), Accent `#0284C7` (sky telemetry).

### Typography
- Type A (0.35): Space Grotesk (headings/KPIs) + Plus Jakarta Sans (body) + JetBrains Mono (metrics/codes).
- Type B (0.25): Outfit (headings/KPIs) + Inter (body) + IBM Plex Mono (timestamps/codes).
- Type C (0.20): Barlow (headings/KPIs) + DM Sans (body) + Roboto Mono (telemetry).
- Type D (0.10): Manrope (headings/KPIs) + Source Sans 3 (body) + Fira Code (data).
- Type E (0.10): Sora (headings/KPIs) + Work Sans (body) + Space Mono (metrics).

### Shape
- Shape A (0.35): Crisp 1px hairline borders, 12px card radius, 8px inner radius, flat tonal surfaces.
- Shape B (0.25): Ultra-clean 8px technical radius, subtle 1px borders, zero drop shadows.
- Shape C (0.20): Soft 16px outer containers, 10px inner cards, diffused ambient shadow.
- Shape D (0.10): Sharp 4px cockpit instrumentation radius, high-contrast 1px structural dividers.
- Shape E (0.10): Pill-accented navigation (9999px) with 12px bento cards and subtle tonal elevation.

### Layout
- Layout A (0.35): Asymmetric KPI strip (dominant Délai Moyen/Vol + 3 compact metrics), 8/4 split chart & Points Clés + Causes bar.
- Layout B (0.30): Top operational status banner (S50 tension alert + annual progress), 4-col KPI row, 7/5 chart + structured Insights & Causes.
- Layout C (0.15): Left compact summary rail (4 KPIs + Causes) beside wide weekly deviation chart and key takeaways.
- Layout D (0.10): Full-width weekly deviation chart hero above 4-col KPIs and horizontal 2-col Points Clés / Causes.
- Layout E (0.10): 2x2 KPI bento paired with Causes donut/bar on top, full-width weekly chart below.

### Density
- Density A (0.40): Operational balanced — generous 24px card padding, concise 1-line KPI sublabels, scannable tabular numbers.
- Density B (0.25): Compact cockpit — 16px padding, tight 12px grid gaps, zero wasted vertical space.
- Density C (0.20): Airy executive — 28px padding, large breathing room around chart and key metrics.
- Density D (0.10): Structured high-contrast — clear section dividers, medium 20px padding, strong typographic scale.
- Density E (0.05): Ultra-lean — minimal chrome, max 3 data points per card, progressive disclosure.

## Selected

- Palette: Surface `#F6FAF7`, Primary `#047857` (emerald control), Accent `#E11D48` (crimson alert).
- Type: Space Grotesk (headings/KPIs) + Plus Jakarta Sans (body) + JetBrains Mono (metrics/codes).
- Shape: Crisp 1px hairline borders, 12px card radius, 8px inner radius, flat tonal surfaces.
- Layout: Top operational status banner (S50 tension alert + annual progress), 4-col KPI row, 7/5 chart + structured Insights & Causes.
- Density: Operational balanced — generous 24px card padding, concise 1-line KPI sublabels, scannable tabular numbers.
