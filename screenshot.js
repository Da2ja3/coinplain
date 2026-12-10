/* CoinPlain verification + screenshots.
   Loads the app against the local dev proxy (live CoinGecko + Solana RPC),
   exercises the holdings, converter and wallet lookup, and saves 4 screenshots
   into docs/. Exits non-zero if any check fails. */
const { chromium } = require('/home/hatch/workspace/long-tail-agentlens/demo-video/work/node_modules/playwright-core');
const fs = require('fs');

const CHROME = process.env.HOME + '/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const APP = 'http://localhost:8005/?apiBase=http://localhost:8472&solRpc=http://localhost:8472/solana-rpc';
const DOCS = '/home/hatch/workspace/long-tail-consumer-apps/docs/';

const sleep = ms => new Promise(r => setTimeout(r, ms));
let failures = [];
function check(name, ok, extra) {
  console.log((ok ? 'PASS' : 'FAIL') + ' ' + name + (extra ? ' | ' + extra : ''));
  if (!ok) failures.push(name);
}

(async () => {
  const browser = await chromium.launch({
    executablePath: CHROME,
    headless: true,
    args: ['--disable-gpu', '--disable-gpu-compositing', '--no-sandbox', '--hide-scrollbars']
  });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

  await page.goto(APP, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForSelector('#popular-list .token-row', { timeout: 30000 });
  await page.waitForSelector('#solana-list .token-row', { timeout: 30000 });
  await sleep(500);

  check('data pill shows Live data', (await page.locator('#data-pill').innerText()).includes('Live data'));
  check('popular list has 10 rows', (await page.locator('#popular-list .token-row').count()) === 10);
  check('solana list has rows', (await page.locator('#solana-list .token-row').count()) >= 4);
  const popularText = await page.locator('#popular-list').innerText();
  check('popular list names Bitcoin', popularText.includes('Bitcoin'));

  // --- Example holdings ---
  await page.click('#example-btn');
  await page.waitForSelector('#holdings .holdings-table', { timeout: 10000 });
  await sleep(300);
  const totalLine = await page.locator('#total-line').innerText();
  check('summary total mentions a dollar value', totalLine.includes('$'), totalLine);
  const summaryLine = await page.locator('#summary-line').innerText();
  check('summary names the biggest holding', /biggest holding is/i.test(summaryLine), summaryLine.slice(0, 120));
  const holdingsText = await page.locator('#holdings').innerText();
  check('holdings show Bitcoin, Ethereum, Solana', holdingsText.includes('Bitcoin') && holdingsText.includes('Ethereum') && holdingsText.includes('Solana'));
  check('no em dashes in holdings text', !holdingsText.includes('\u2014'));

  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await sleep(400);
  await page.screenshot({ path: DOCS + 'screenshot-holdings.png' });

  // --- Converter ---
  await page.fill('#check-amount', '2.5');
  await page.click('#check-btn');
  await sleep(300);
  const checkResult = await page.locator('#check-result').innerText();
  check('converter values 2.5 BTC in dollars', /2.5 BTC is worth \$[\d,]+/.test(checkResult), checkResult.slice(0, 100));
  await page.evaluate(() => document.querySelector('[aria-label="How much is it worth"]').scrollIntoView({ block: 'start' }));
  await sleep(400);
  await page.screenshot({ path: DOCS + 'screenshot-converter.png' });

  // --- Solana section ---
  await page.evaluate(() => document.querySelector('[aria-label="Solana corner"]').scrollIntoView({ block: 'start' }));
  await sleep(400);
  await page.screenshot({ path: DOCS + 'screenshot-solana.png' });

  // --- Wallet lookup via the proxied Solana RPC (system program address, 1 lamport) ---
  await page.fill('#wallet-address', '11111111111111111111111111111111');
  await page.click('#lookup-btn');
  await page.waitForFunction(() => document.querySelector('#wallet-line').textContent.includes('SOL'), { timeout: 20000 });
  const walletLine = await page.locator('#wallet-line').innerText();
  check('address lookup renders a SOL balance', walletLine.includes('SOL'), walletLine.slice(0, 120));

  // --- Popular coins ---
  await page.evaluate(() => document.querySelector('[aria-label="Popular coins today"]').scrollIntoView({ block: 'start' }));
  await sleep(400);
  await page.screenshot({ path: DOCS + 'screenshot-popular.png' });

  // --- Phantom connect path, with a fake injected provider ---
  const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx2.addInitScript(() => {
    window.solana = {
      isPhantom: true,
      connect: async () => ({ publicKey: { toString: () => '11111111111111111111111111111111' } })
    };
  });
  const page2 = await ctx2.newPage();
  await page2.goto(APP, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page2.waitForSelector('#popular-list .token-row', { timeout: 30000 });
  await page2.click('#connect-wallet');
  await page2.waitForFunction(() => document.querySelector('#wallet-line').textContent.includes('SOL'), { timeout: 20000 });
  const phantomLine = await page2.locator('#wallet-line').innerText();
  check('Phantom connect path renders a SOL balance', phantomLine.includes('Your wallet holds'), phantomLine.slice(0, 120));

  check('no page or console errors', errors.length === 0, errors.slice(0, 3).join(' ; '));

  await browser.close();
  if (failures.length) {
    console.log('FAILURES: ' + failures.join(', '));
    process.exit(1);
  }
  console.log('ALL CHECKS PASSED');
})().catch(e => { console.error('SCRIPT FAIL', e); process.exit(1); });
