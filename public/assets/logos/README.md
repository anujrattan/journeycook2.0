# Logo & Brand Assets

Place your brand assets in this folder. They will be served publicly at `/assets/logos/`.

## Usage in code

```tsx
// Reference in any component:
<img src="/assets/logos/journeycook-logo.svg" alt="JourneyCook" />
```

## Recommended file names

| File | Purpose |
|------|---------|
| `journeycook-logo.svg` | Primary logo (light version for dark backgrounds) |
| `journeycook-logo-dark.svg` | Logo for light backgrounds (if needed) |
| `journeycook-icon.svg` | Icon/monogram only |
| `journeycook-wordmark.svg` | Text-only wordmark |

## Supported formats
- `.svg` — preferred (scalable, crisp at all sizes)
- `.png` — use @2x or @3x for retina
- `.webp` — for photographic assets

Once your logo is placed here, let the AI know the filename and primary brand colors
so the navbar, footer, and accent colors can be updated to match.

## Files in use

| File | Where |
|------|-------|
| `JC - No bg.png` | Full logo, top left of every page and in the footer. Always shown in its own colours. |
| `realtycook-journeycook.png` | Joint logo, offered on itineraries. |
| `journeycook-mark.jpg` | Round JC mark, original 640px. |
| `journeycook-mark-256.jpg` | Round JC mark for UI accents (sticky CTA, enquiry page, comparison table, footer). |
| `/favicon.svg`, `/favicon-48.png`, `/apple-touch-icon.png` | Generated from the round JC mark. |
