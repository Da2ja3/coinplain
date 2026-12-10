# CoinPlain

Your crypto, in plain words. Type in what you hold and CoinPlain tells you what it is worth, what changed today, and a simple daily summary. No jargon, no charts full of indicators.

Built for the **Superteam x CoinGecko Long Tail hackathon, Consumer Apps track**, December 2026.

**Live demo:** https://da2ja3.github.io/coinplain/

## What it does

- **Today, in plain words.** One big sentence at the top: what your crypto is worth, how much more or less that is than yesterday, and which holding did the best and worst. For example: "Your crypto is worth US$6,936. That is US$389.69 less than yesterday, about 5.3% down."
- **Your holdings.** Pick a coin from the top 100, type in how much you hold, and CoinPlain shows the live price, the value, and the 24 hour change in plain words ("It went up about 3.1% today"). Edit any amount in place, remove a coin, or tap "Try an example" to see it work. Holdings are saved on your device only. Nothing leaves your browser except the price calls.
- **How much is it worth?** A quick check without adding anything to your holdings. Pick a coin and an amount and get one plain sentence: "2.5 BTC is worth US$118,588 right now."
- **Solana corner.** SOL and the top Solana tokens, in plain words, with stablecoins and wrapped tokens filtered out. Connect a Phantom wallet to see your own SOL balance and what it is worth, or paste any Solana address to look it up. CoinPlain only reads the balance. It never asks for your keys and never moves anything.
- **Popular coins today.** The ten biggest coins by market value, each with its price and its 24 hour move in plain words.
- **Live prices.** Prices refresh every 3 minutes, or on demand with "Refresh prices". The time of the last update is shown in the header.

## Screenshots

![Your holdings with a plain-words daily summary](docs/screenshot-holdings.png)

![The quick value checker](docs/screenshot-converter.png)

![Solana corner with wallet check](docs/screenshot-solana.png)

![Popular coins today](docs/screenshot-popular.png)

## Run it locally

No build step and no API key needed. The app uses the CoinGecko public API.

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

Or serve the folder with any static server, for example `npx serve`.

## Deploy

### GitHub Pages

1. Push this repo to GitHub.
2. In the repo, open Settings, then Pages.
3. Under "Build and deployment", choose "Deploy from a branch", branch `main`, folder `/ (root)`.
4. The site goes live at `https://<username>.github.io/coinplain/`.

### Netlify

1. Import the repo into Netlify, or run `netlify deploy --prod` from this folder.
2. Optional: set the environment variable `COINGECKO_API_KEY` to your CoinGecko Analyst key. The serverless function in `netlify/functions/coingecko.js` then proxies CoinGecko calls through the Pro API with the higher Analyst limits. Without the key, the site uses the public API and works the same way.
3. Never commit a real key. Copy `.env.example` to `.env` for local use only.

## How CoinGecko API is used

CoinGecko data is the core of the product: every number on screen comes from one of these calls.

| Need | Endpoint |
| --- | --- |
| Coin list, prices and 24h change (holdings, converter, popular coins) | `GET /coins/markets?vs_currency=usd&order=market_cap_desc&per_page=100&price_change_percentage=24h` |
| Solana corner | `GET /coins/markets?vs_currency=usd&category=solana-ecosystem&order=market_cap_desc&per_page=50&price_change_percentage=24h` |
| With an Analyst key (optional, via the Netlify proxy) | Same calls through `https://pro-api.coingecko.com/api/v3` with the `x-cg-pro-api-key` header |

The public API is enough for the demo. The 24 hour change for each holding is worked out from the live 24 hour price move: yesterday's value is the current value divided by (1 + the 24 hour percentage change), and the change is the difference. Nothing is invented. When the Analyst key arrives, set it as `COINGECKO_API_KEY` in the Netlify environment and the proxy takes over automatically on Netlify deploys.

## How Solana is used

- **Wallet connect.** The "Connect Phantom wallet" button uses the Phantom injected provider (`window.solana`) to connect the user's Solana wallet, then reads the SOL balance.
- **Address lookup.** Paste any Solana address and CoinPlain reads its SOL balance with a plain JSON-RPC `getBalance` call to the Solana mainnet RPC (`https://api.mainnet-beta.solana.com`). No wallet or sign-in needed.
- **SOL price.** The SOL balance is valued with the live SOL price from CoinGecko, and the 24 hour change is shown in the same plain words as the rest of the app.
- **Solana tokens.** The Solana corner reads the top Solana tokens from CoinGecko's `solana-ecosystem` category. Stablecoins, pegged dollars, wrapped tokens and tokenised funds are filtered out, so the list shows tokens that actually move.

## Local development

`dev-proxy.py` is a small dev-only proxy that forwards requests to the CoinGecko API and the Solana RPC. It exists for environments where the browser has no direct internet access (for example, taking screenshots in a sandboxed headless browser). It is not part of the shipped app.

```bash
python3 dev-proxy.py   # listens on http://localhost:8472
# open http://localhost:8000/?apiBase=http://localhost:8472&solRpc=http://localhost:8472/solana-rpc
```

`screenshot.js` runs the headless-browser verification (holdings, converter, wallet lookup, Phantom connect with an injected test provider) and saves the screenshots in `docs/`.

## Attribution

Data by [CoinGecko](https://www.coingecko.com). Prices and market data are CoinGecko data; CoinPlain turns them into plain words. Not financial advice.

## Team

- Adedeji Adekunle — [@Chrixprime](https://x.com/Chrixprime) on X, [Da2ja3](https://github.com/Da2ja3) on GitHub.

Built 10 December 2026, during the Long Tail hackathon build window (1–15 December 2026).
