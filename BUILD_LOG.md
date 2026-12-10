# CoinPlain build log

## 10 December 2026

- Built the app as a static site (plain HTML/CSS/JS, no build step) so a judge can run it from the README with one command. Deliberately distinct from AgentLens (AI Agents track): light warm paper design instead of a dark leaderboard, holdings and plain-words summary instead of agent briefs, no agent log or watchlist.
- Verified live, without a key, against the CoinGecko public API (`https://api.coingecko.com/api/v3`): `/coins/markets` top 100 and `solana-ecosystem`, plus the Solana mainnet RPC `getBalance`. Example holdings at verification time: 0.05 BTC, 1.5 ETH, 40 SOL, worth US$6,936, down US$389.69 on the day. BTC US$47,427, ETH US$1,464, SOL US$59.21.
- Verified in a headless browser against a local dev proxy (`dev-proxy.py`): holdings table and plain-words summary, converter (2.5 BTC is worth US$118,588), Solana address lookup, and the Phantom connect path (with an injected test provider). No page or console errors.
- Fixed during testing: the dev proxy needed a CORS preflight (`OPTIONS`) handler or the browser's Solana RPC POST failed with "Failed to fetch"; the Solana stablecoin filter first let USDG, USYC and USDY through (keyword filter on name plus symbol now catches them); the `solana-ecosystem` top 12 is mostly stablecoins and wrapped BTC, so the call now fetches 50 and filters to the first 6 moving tokens; a zero SOL balance now reads "holds 0 SOL" instead of a US$0.000000 value line.
- Screenshots in `docs/` were taken with a headless browser against the local dev proxy, because the sandbox browser has no direct internet egress. In a normal browser the app calls the CoinGecko API and the Solana RPC directly.
- Port note: the sandbox already had servers on 8001 (a sibling project's app) and 8472 (a stale AgentLens proxy). CoinPlain was verified on port 8005 with its own proxy on 8472. This does not affect the shipped app, which needs no local ports.

## Still outstanding (not part of this build)

- The GitHub repo (Da2ja3/coinplain) still needs creating, and GitHub Pages enabling (Settings, then Pages, deploy from branch `main`, folder root). The live demo and repo links in the README and `submission-details.md` are placeholders until then.
- The demo video (shot list and script in `DEMO_VIDEO_SHOTLIST.md`) still needs recording. Target 2m 30s, limit 3 minutes.
- The Superteam submission itself (track listing: Long Tail: Consumer Apps with CoinGecko Data) still needs submitting before 15 Dec 2026, 23:59 UTC.
- Per the Builder Kit checklist, post about the build on X and tag @coingecko_api and @superteam.
- The CoinGecko Analyst API key (claimed 10 Dec 2026 for AgentLens) is not stored in any file or in the repo. If it is used here, set `COINGECKO_API_KEY` in the Netlify site environment once the site is linked to Netlify; the Netlify proxy function is already in place.
