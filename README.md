# Tooniboy scraper (Bun)

Local, read-only prototype using Bun and Cheerio. Install with `bun install` then run `bun run dev` in this folder. It listens on localhost:5001 to avoid clashing with HiAnime on 5000. Run `bun test` for a synthetic parser fixture.

GET endpoints:
- `/ping`
- `/api/v1/home`
- `/api/v1/anime?page=1`
- `/api/v1/hindi?page=1`
- `/api/v1/cartoon?page=1`
- `/api/v1/movies?page=1`
- `/api/v1/search?q=mas` (uses /s?q=mas, optional kind=movie or kind=series, page 2+ unverified)
- `/api/v1/page?path=%2Fhome` (returns page type, titles, same-series episodeLinks and static iframe candidates)
- `/api/v1/embeds?path=%2Fhome` (static public iframe candidates only, known ad host excluded)

The source pages were observed in a web text view, not raw HTML. Selectors are inferred; live execution was not possible in the build environment. Cards using JavaScript-only navigation may return null pageUrl. JavaScript-generated players and episode lists are not resolved. An empty embeds result is not an error. This project does not download videos, bypass access controls, or verify content rights. Use only with authorization and respect site terms and robots rules. Robots.txt could not be verified; check permissions before live use. Local-only binding, a 5-minute cache, one-second minimum request spacing, same-origin requests and no redirect following are included. Do not expose publicly without further review.

## Deploy to Vercel

Extract the ZIP and open PowerShell in the folder containing package.json and
vercel.json. Run `npx vercel@latest` and follow the prompts. The app requires no
environment variables. For a Git import, use the folder containing package.json
as the Vercel Root Directory and leave the build settings at their defaults.

Open /ping and /api/v1/search?q=mas on the preview URL. Once verified, run
`npx vercel@latest --prod`. The cache and request queue are per function instance.
