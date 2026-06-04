# Source Assets (Vite-processed)

Place assets here that need to be imported and processed by Vite (e.g. for hashing, optimization).

## Usage

```tsx
import logoUrl from './assets/journeycook-logo.svg'

<img src={logoUrl} alt="JourneyCook" />
```

## Difference from /public/assets/
- `src/assets/` — imported in code, Vite adds content hash to filename (cache-busting)
- `public/assets/` — served as-is, referenced by static URL path

For logos used in the navbar/footer, either location works.
Prefer `public/assets/logos/` for simplicity.
