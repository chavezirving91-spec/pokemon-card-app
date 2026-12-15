# Binder

A phone-first app for swiping through a Pokémon TCG set. Right means you want it, left means pass, up means you already own it. Wishlist, owned, and passed lists stay on the phone, and a JSON backup can move them to another device.

Black & White is the era that's switched on: base through Legendary Treasures (Radiant Collection included), Dragon Vault, and BW Black Star Promos. Later eras are listed in `src/catalog.ts` and turned off until their set IDs are pasted in from the API.

## Run it

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`) on your phone if the computer and phone are on the same network, or on the computer itself. `npm test` runs the logic tests. `npm run build` then `npm run preview` serves the production build at `http://localhost:4173/pokemon-card-app/` (the production `base` is the GitHub Pages path).

Card data, images, and prices come from the [Pokémon TCG API](https://docs.pokemontcg.io/) v2. It works without a key, at a lower rate limit. To raise the limit, copy `.env.example` to `.env` and set `VITE_POKEMONTCG_API_KEY`, then restart the dev server.

## Open it on your phone (GitHub Pages)

The production build is set up for GitHub Pages at:

https://chavezirving91-spec.github.io/pokemon-card-app/

That path is the repository name, so Vite's production `base` is `/pokemon-card-app/`. Routes stay in the URL hash (`#/set/bw1`), which Pages can host with no extra redirects. `.github/workflows/pages.yml` installs, tests, builds, and deploys `dist` on every push to `main`.

Pages is not on until you flip the source once:

1. Open the repository on GitHub and go to **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions** (leave the workflow as "Deploy GitHub Pages").
3. If this repository is still private and the Pages settings say private Pages need a paid plan, make the repository public. GitHub's free plan only publishes Pages from a public repository. A private Pages site (paid plan) also asks the phone to be signed in to GitHub.
4. Push to `main`, or re-run **Deploy GitHub Pages** from the Actions tab. The first green run is the site above.

## How to use it

1. Pick a set.
2. Swipe the card art, or use the Pass, Own, and Want buttons. Undo puts the last change back.
3. Open Lists for the wishlist total, per-set progress (`Reviewed 42% · 48/115`, `Owned 3/12 wanted · 25%`), and to move a card between lists.
4. Export writes `binder-YYYY-MM-DD.json`. Import can replace your lists or merge into them.

Holos+ keeps holos, ultras, secret rares, and cards that are only sold as holofoil (Radiant Collection, Dragon Vault). New only hides cards you've already swiped. Both stick on this phone.

## Add another era

Set IDs are not guessed. Query the API, then edit `src/catalog.ts`:

```bash
curl 'https://api.pokemontcg.io/v2/sets?q=series:"XY"&orderBy=releaseDate&pageSize=250'
```

Paste the sets into that era's `sets` array (same shape as the Black & White entries) and set `enabled: true`. The set picker, swiper, prices, and progress all read from `enabledSets()`.

## Backup shape

```json
{
  "app": "binder",
  "version": 1,
  "exportedAt": "2026-12-14T00:00:00.000Z",
  "decisions": {
    "bw1-1": { "status": "want", "setId": "bw1", "at": 1734134400000 }
  }
}
```

`status` is `want`, `own`, or `pass`.

## Limitations

- Prices are whatever pokemontcg.io last stored. Some cards have no TCGplayer or Cardmarket price. The wishlist total uses TCGplayer market (mid, then low, if market is missing) for the usual printing: holofoil on holos and holo-only cards, otherwise the normal printing. Reverse holos are shown on the card and left out of the total. Cardmarket is in euros and is also left out of the total. TCGplayer "high" is the top listing and can be far above market.
- A set is cached on the phone for 18 hours so the next visit opens immediately. Refresh prices from the rarity sheet, or from a failed row on the lists screen.
- Without an API key the free rate limit applies, and the API sometimes returns 500/502. The app retries, and a set you already opened still works offline from the cache.
- A few cards have no rarity in the API (some Dragon Vault trainers). Promo numbers are irregular (`BW01`, `BW004`) and sort by the digits at the end.
- There is no account. Clearing site data clears the lists unless you exported a backup.
