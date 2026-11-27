---
name: CodeTrack
description: Coding practice, contest performance, and open-source activity in one workspace.
colors:
  light-action: '#202b1c'
  light-action-hover: '#38472d'
  light-action-ink: '#f8fbee'
  light-accent: '#416629'
  light-focus: '#4c7a2a'
  light-good: '#386125'
  light-good-bg: '#eaf1df'
  light-warn: '#856018'
  light-warn-bg: '#f9f0db'
  light-error: '#a53531'
  light-error-bg: '#fcebe8'
  light-page: '#f7f8f2'
  light-surface: '#fff'
  light-subtle: '#eef0e8'
  light-ink: '#181e16'
  light-muted: '#586254'
  light-line: '#dce1d4'
  light-heat-0: '#e9eee2'
  light-heat-1: '#cfdfba'
  light-heat-2: '#abc686'
  light-heat-3: '#78a257'
  light-heat-4: '#426d32'
  dark-action: '#c9f374'
  dark-action-hover: '#ddff9e'
  dark-action-ink: '#1a2314'
  dark-accent: '#b8ea76'
  dark-focus: '#c9f374'
  dark-good: '#c3f292'
  dark-good-bg: '#2a3d23'
  dark-warn: '#f4ce82'
  dark-warn-bg: '#3a311e'
  dark-error: '#ffaaa2'
  dark-error-bg: '#452a28'
  dark-page: '#171d16'
  dark-surface: '#20281d'
  dark-subtle: '#283124'
  dark-ink: '#f4f7ed'
  dark-muted: '#b1bdaa'
  dark-line: '#384434'
  dark-heat-0: '#343e30'
  dark-heat-1: '#405a36'
  dark-heat-2: '#5c8050'
  dark-heat-3: '#91b864'
  dark-heat-4: '#c9f374'
  preview-surface: '#20281d'
  preview-ink: '#f2f6ea'
  preview-muted: '#aebba7'
  preview-line: '#3a4635'
  preview-accent: '#c9f374'
  preview-heat-0: '#364131'
  preview-heat-1: '#49613d'
  preview-heat-2: '#668b4d'
  preview-heat-3: '#93bd5e'
  preview-heat-4: '#c9f374'
typography:
  display:
    fontFamily: Manrope, system-ui, sans-serif
    fontSize: clamp(3.45rem, 5.65vw, 5.4rem)
    fontWeight: 800
    lineHeight: 0.99
    letterSpacing: -.04em
  headline:
    fontFamily: Manrope, system-ui, sans-serif
    fontSize: 2.45rem
    fontWeight: 800
    lineHeight: 1.16
    letterSpacing: -.03em
  title:
    fontFamily: Manrope, system-ui, sans-serif
    fontSize: 1.26rem
    fontWeight: 800
    lineHeight: 1.16
    letterSpacing: -.03em
  body:
    fontFamily: Manrope, system-ui, sans-serif
    fontSize: 15px
    fontWeight: 500
    lineHeight: 1.55
  label:
    fontFamily: Manrope, system-ui, sans-serif
    fontSize: .82rem
    fontWeight: 800
    lineHeight: 1.55
  metric:
    fontFamily: Manrope, system-ui, sans-serif
    fontSize: 1.9rem
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: -.035em
rounded:
  cell: 2px
  tag: 5px
  filter: 7px
  field: 8px
  button: 9px
  share-preview: 12px
  panel: 14px
  product-preview: 16px
spacing:
  heatmap-gap: 3px
  tag-gap: 4px
  control-gap: 8px
  grid-gap: 12px
  dashboard-section-gap: 32px
  page-gutter: clamp(20px, 5.7vw, 96px)
components:
  button-primary:
    backgroundColor: '{colors.light-action}'
    textColor: '{colors.light-action-ink}'
    rounded: '{rounded.button}'
    padding: 0 15px
    height: 42px
  button-primary-hover:
    backgroundColor: '{colors.light-action-hover}'
  button-outline:
    backgroundColor: '{colors.light-surface}'
    textColor: '{colors.light-ink}'
    rounded: '{rounded.button}'
    padding: 0 15px
    height: 42px
  button-outline-hover:
    backgroundColor: '{colors.light-subtle}'
  button-text:
    textColor: '{colors.light-muted}'
    rounded: '{rounded.button}'
    padding: 0 15px
    height: 42px
  button-text-hover:
    backgroundColor: '{colors.light-subtle}'
    textColor: '{colors.light-ink}'
  profile-field:
    backgroundColor: '{colors.light-page}'
    textColor: '{colors.light-ink}'
    rounded: '{rounded.field}'
    padding: 8px 10px
    height: 42px
  nav-item:
    textColor: '{colors.light-muted}'
    rounded: '{rounded.field}'
    padding: 11px 12px
  nav-item-current:
    backgroundColor: '{colors.light-good-bg}'
    textColor: '{colors.light-good}'
  filter-chip:
    backgroundColor: '{colors.light-surface}'
    textColor: '{colors.light-muted}'
    rounded: '{rounded.filter}'
    padding: 5px 9px
    height: 36px
  filter-chip-active:
    backgroundColor: '{colors.light-good-bg}'
    textColor: '{colors.light-good}'
  tag:
    backgroundColor: '{colors.light-subtle}'
    rounded: '{rounded.tag}'
    padding: 2px 6px
  platform-card:
    backgroundColor: '{colors.light-surface}'
    textColor: '{colors.light-ink}'
    rounded: '{rounded.panel}'
    padding: 14px
  product-preview:
    backgroundColor: '{colors.preview-surface}'
    textColor: '{colors.preview-ink}'
    rounded: '{rounded.product-preview}'
  heatmap:
    backgroundColor: '{colors.light-surface}'
    textColor: '{colors.light-ink}'
    rounded: '{rounded.panel}'
    padding: 15px
---

# Design System: CodeTrack

## Overview

**Creative North Star — "Progress at a glance"**

CodeTrack uses a pale green canvas and a compact hierarchy to keep coding metrics, dates, and platform names easy to scan. Manrope carries the interface from the landing headline to dashboard labels. Tabular figures and quiet rules organize values into rows and columns.

The dark product preview shows the same data patterns in a self-contained sample. The workspace opens in light mode by default and remembers a manually selected theme. Both workspace themes keep the same layout and geometry.

**Key Characteristics**

- Pale green and evergreen surfaces with lime accents in the product preview and dark theme.
- Tabular figures, close-set headings, and compact supporting labels.
- Thin rules around panels and between related rows and metrics.

## Colors

### Primary

- Use deep evergreen for light-mode primary actions. Use lime with dark text for dark-mode primary actions. Each mode has a corresponding hover fill and keyboard focus color.
- Use the theme accent for emphasis, including the landing headline accent, metric icons, and registration links. Preview Lime marks the active preview tab and the sample-data indicator.

### Secondary

Use paired foreground and fill colors for positive, caution, and error states. Positive tints also identify the current dashboard section and active contest filter. Difficulty and rating change use their matching semantic pairs.

### Tertiary

The activity calendar maps activity density from level 0 through level 4. The dashboard has a five-step ramp for each color mode. The landing preview has its own five-step ramp, fixed to the evergreen preview surface.

### Neutral

The light theme uses a pale page with white panels and a subtly green rule color. The dark theme uses evergreen page and panel tones with pale text and muted green-gray supporting text. The fixed preview and share card pair their evergreen fill with pale foreground, secondary text, and rules.

## Typography

Manrope is self-hosted as a variable font with weights 400–800. The fallback stack is system UI and sans serif.

- Use the display style for the landing headline. Its compact line height and negative tracking keep short phrases together. The headline shrinks at the 900px, 520px, and 360px breakpoints.
- Use headline for the workspace page title. Use title for dashboard section headings.
- Use body for descriptions and general interface text. Keep explanatory labels and metric captions in the smaller supporting sizes shown in the dashboard.
- Use the metric style for prominent workspace values. Preview counters use their own slightly looser line height.

**The Tabular Figures Rule.** Use tabular figures in comparable data, including summary metrics, ranks, ratings, and share statistics.

## Layout

The landing is centered inside a 1,280px maximum width with fluid side gutters. At desktop sizes, copy and the wider product preview share a two-column hero. Integrations use a ruled band, and the features section pairs an introduction with divided feature rows.

The dashboard uses a sticky 218px side rail, a top toolbar, and a main column capped at 1,480px. The main column uses fluid horizontal padding (20–56px). The connection editor, four-cell overview, platform cards, heatmap, and contest sections form a vertical flow. Overview cells share a panel and use internal dividers. The overview has four columns on desktop. Forms and platform cards begin with four columns and the contest schedule begins with three.

- At 1,130px and narrower, the sidebar narrows to 175px, and forms, platform cards, and upcoming contests use two columns.
- At 900px and narrower, the dashboard rail becomes horizontal top navigation.
- At 740px and narrower, the landing hero and integration heading stack, and the dashboard heatmap shows a scroll hint.
- At 520px and narrower, landing links in the header collapse, the feature section stacks, and the horizontal dashboard nav becomes five equal text tabs. The overview becomes a two-by-two grid, while platform and upcoming contest cards stack.
- At 360px and narrower, the connection fields stack into a single column.

## Elevation & Depth

The landing preview uses a soft ambient shadow. The share dialog uses a dark backdrop, while its card has the same evergreen palette as the landing preview. Dashboard surfaces use tonal layering and fine borders.

**The Dashboard Surface Rule.** Use background fills and thin rules to define dashboard groups. The landing preview carries the ambient shadow.

## Shapes

Use gently rounded dashboard panels (14px) and a slightly softer clipped product preview (16px). Controls use small corners (8px for inputs and dashboard navigation, 9px for standard buttons). Data tags use tight corners (5px), and calendar cells use a slight curve (2px). Circles identify compact status dots and user avatars. The CodeTrack mark pairs a lime tile with a dark angle-bracket glyph.

## Components

### Buttons

Use filled buttons for primary actions, outlined buttons for supporting actions, and text buttons for low-emphasis actions. Standard buttons have a 42px minimum height, 15px horizontal padding, and a 9px radius. Compact buttons use a 38px minimum height. Primary hover shifts the button fill, and outlined or text-button hover uses a subtle neutral fill. Keyboard focus uses a 2px outline with a 4px offset. Disabled buttons dim to 66% opacity and use a wait cursor.

### Inputs

Platform fields use a visible label with an icon and optional connection status. The neutral page fill, 1px rule, and 8px corners define a 42px minimum-height control. Use a theme accent caret and the shared focus outline.

### Chips

Compact data tags use a subtle fill with tightly rounded corners. Contest filters are bordered button chips. Their selected state uses the positive text and fill pair. Difficulty and rating change tags use the corresponding semantic color pairs.

### Cards and grouped data

Platform and schedule cards use a bordered surface with 14px corners and 14px padding. Platform cards emphasize the main numeric value, then use rules to divide supporting details. The shared overview panel uses dividers to group four comparable metrics.

### Navigation

Landing navigation uses compact text links with underline on hover. Dashboard navigation pairs labels with stroke icons and uses a subtle fill on hover and a positive tint for the current section. At narrow widths the dashboard navigation moves above the toolbar and becomes a five-column text row.

### Sample preview and activity calendar

The sample preview keeps its dark finish across themes. It uses a labeled sample indicator, a row of three metrics, and underlined active controls for Activity, Platforms, and Contests. The Activity preview shows 20 weeks. The full dashboard calendar lays out 53 weeks in seven rows. Weekday labels stay pinned while the calendar scrolls horizontally. Pair cell intensity with a legend to make the scale explicit.

## Do's and Don'ts

- Do align comparable figures and enable tabular numerals for metrics, ranks, and ratings.
- Do pair a status color with visible wording or a numeric sign.
- Do keep the Sample data label visible in every preview tab.
- Do preserve visible keyboard focus in both workspace themes and in the preview.
- Don’t turn each overview value into its own floating card. Group the values inside one ruled panel.
- Don’t use green intensity to communicate status severity. The activity ramp indicates amount of activity.
- Don’t clip the dashboard activity calendar at narrow widths. Keep the horizontal scroll area available.
