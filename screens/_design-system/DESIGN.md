---
name: "RADIS FMP — Design System"
description: "Système de design opérationnel pour le tableau de bord FMP RADIS (EUROCONTROL / DSNA), conçu pour la lisibilité immédiate des indicateurs de trafic et de retard."
---

## Overview

RADIS FMP est un outil de pilotage et d'analyse de la performance du contrôle aérien (Flow Management Position) destiné aux équipes opérationnelles et d'encadrement des ACC (notamment Reims ACC). L'interface privilégie une **lisibilité opérationnelle immédiate** : les signaux de tension (semaines en dégradation, causes dominantes de retard) et les tendances positives (amélioration annuelle) sont hiérarchisés sans ambiguïté sur des surfaces claires, aérées et structurées par des bordures nettes.

Le style adopte une esthétique **technique moderne et épurée** : fonds vert-gris très pâles (`#F6FBF5`), cartes blanches nettes délimitées par des filets de 1px sans ombres portées lourdes, typographie géométrique lisible pour les chiffres clés et police monospace pour les horodatages et codes semaine.

## Colors

La palette repose sur un **Émeraude Contrôle** (`#005D42` / `#047857`) qui incarne le fonctionnement nominal et les améliorations par rapport à N-1, associé à un **Cramoisi Alerte** (`#BE0037`) réservé exclusivement aux pics de tension et retards en hausse. L'ambre (`#904D00`) signale les états de suivi intermédiaires (avancement annuel, cause météo) et le bleu télémétrie (`#006398`) distingue les catégories techniques secondaires.

```yaml
colors:
  light:
    primary: "#005D42"
    on-primary: "#FFFFFF"
    primary-container: "#047857"
    on-primary-container: "#9FFDD3"
    secondary: "#006A63"
    on-secondary: "#FFFFFF"
    secondary-container: "#99EFE5"
    on-secondary-container: "#006F67"
    tertiary: "#7D4200"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#A05600"
    on-tertiary-container: "#FFE5D3"
    error: "#BE0037"
    on-error: "#FFFFFF"
    error-container: "#FFDADA"
    on-error-container: "#920028"
    background: "#F6FBF5"
    on-background: "#181D1A"
    surface: "#F6FBF5"
    surface-dim: "#D7DBD6"
    surface-bright: "#F6FBF5"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F0F5F0"
    surface-container: "#EBEFEA"
    surface-container-high: "#E5E9E4"
    surface-container-highest: "#DFE4DF"
    on-surface: "#181D1A"
    surface-variant: "#D9E5DD"
    on-surface-variant: "#3E4943"
    outline: "#6E7A73"
    outline-variant: "#BDC9C1"
    inverse-surface: "#2C322E"
    inverse-on-surface: "#EDF2ED"
    inverse-primary: "#7BD8B1"
    shadow: "#000000"
    scrim: "#000000"
    warning: "#904D00"
    on-warning: "#FFFFFF"
    warning-container: "#FFDCC3"
    on-warning-container: "#2F1500"
    info: "#006398"
    on-info: "#FFFFFF"
    info-container: "#CCE5FF"
    on-info-container: "#001D31"
  dark:
    primary: "#7BD8B1"
    on-primary: "#003827"
    primary-container: "#047857"
    on-primary-container: "#9FFDD3"
    secondary: "#80D5CB"
    on-secondary: "#003733"
    secondary-container: "#007068"
    on-secondary-container: "#9AF0E5"
    tertiary: "#FFB77D"
    on-tertiary: "#4D2600"
    tertiary-container: "#A05600"
    on-tertiary-container: "#FFE5D3"
    error: "#FFB3B6"
    on-error: "#68001A"
    error-container: "#920028"
    on-error-container: "#FFDADA"
    background: "#101412"
    on-background: "#DFE4DF"
    surface: "#101412"
    surface-dim: "#101412"
    surface-bright: "#353A37"
    surface-container-lowest: "#0A0F0D"
    surface-container-low: "#181D1A"
    surface-container: "#1C211E"
    surface-container-high: "#262B28"
    surface-container-highest: "#313633"
    on-surface: "#DFE4DF"
    surface-variant: "#3E4943"
    on-surface-variant: "#BDC9C1"
    outline: "#88938C"
    outline-variant: "#3E4943"
    inverse-surface: "#DFE4DF"
    inverse-on-surface: "#2C322E"
    inverse-primary: "#006C4E"
    shadow: "#000000"
    scrim: "#000000"
    warning: "#FFB77D"
    on-warning: "#4D2600"
    warning-container: "#6E3900"
    on-warning-container: "#FFDCC3"
    info: "#93CCFF"
    on-info: "#003351"
    info-container: "#004B73"
    on-info-container: "#CCE5FF"
```

## Typography

L'association typographique combine **Space Grotesk** pour les titres et les grands indicateurs chiffrés (KPI), **Plus Jakarta Sans** pour les libellés, les points clés et les textes d'interface, et **JetBrains Mono** pour les codes semaine (`S50`), les horodatages de mise à jour et les identifiants techniques. Tous les chiffres opérationnels utilisent `tabular-nums` afin de garantir un alignement vertical parfait.

```yaml
typography:
  display-lg:
    fontFamily: "Space Grotesk"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 42px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Space Grotesk"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Space Grotesk"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.3px
  headline-md:
    fontFamily: "Space Grotesk"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.2px
  title-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 21px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 19px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  mono-sm:
    fontFamily: "JetBrains Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

La mise en page s'appuie sur une **grille fluide bornée à 1320px** sur desktop (marges latérales de 24px) et sur une **colonne unique fluide** sur mobile (marges de 16px). Le rythme suit une échelle stricte de base 4px / 8px.

- **Bandeau de statut opérationnel** : pleine largeur en tête de contenu pour signaler immédiatement l'état de la semaine en cours (pic de tension S50) et la progression annuelle (`S50 / 52`).
- **Grille KPI** : 4 colonnes égales sur desktop (`grid-cols-4`), 2x2 ou 1 colonne sur mobile (`grid-cols-1 sm:grid-cols-2`).
- **Zone analytique principale** : grille 12 colonnes (`7/5` sur desktop) mettant le graphique d'écart hebdomadaire en avant à gauche et les Points Clés + Causes à droite.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 24px
  page-margin: 24px
```

## Elevation & Depth

L'interface adopte une stratégie **plate et tonale avec filets nets** (zéro ombre portée décorative). La hiérarchie repose sur la superposition de niveaux de surface (`surface` `#F6FBF5` pour le fond de page, `surface-container-low` `#F0F5F0` pour les zones regroupées, `surface-container-lowest` `#FFFFFF` pour les cartes de données) encadrés par des bordures `1px` en `outline-variant`.

## Shapes

Les conteneurs utilisent des angles modérément arrondis (`12px` pour les cartes principales, `8px` pour les sous-conteneurs, onglets et barres de progression) afin d'allier rigueur technique et confort de lecture. Les badges de tendance et étiquettes d'état utilisent une forme pilule (`9999px`).

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  full: 9999px
```

## Motion & Micro-interaction

Les transitions sont rapides, précises et sans rebond superflu. Seules les propriétés `transform`, `opacity` et les couleurs sont animées. Les changements d'onglets ou de filtres s'exécutent en `150ms` ; les retours de survol en `100ms`. L'interface respecte strictement `prefers-reduced-motion`.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  tab-switch:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Ton** : factuel, synthétique, orienté exploitation ATC/FMP. Pas de formulations marketing.
- **Casse** : casse de phrase en français (majuscule initiale uniquement, sauf acronymes `RADIS`, `ACC`, `DSNA`, `EUROCONTROL` et codes `S50`, `N-1`).
- **Format numérique** : séparateur de milliers par espace insécable (`1 058 463`), point décimal (`1.18 min`), signe explicite sur les écarts (`+1.01%`, `-9.31%`, `+389.6%`).
- **Unités** : toujours explicites (`min`, `min/vol`, `vols`, `%`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Select** → `@components/select.html` — `select-native`, `select-custom`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
