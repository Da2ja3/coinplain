/* CoinPlain: your crypto, in plain words.
   Every number on screen comes from the CoinGecko public API.
   No sign-up, no key, nothing leaves the browser except the API calls. */
(function () {
  'use strict';

  var params = new URLSearchParams(window.location.search);
  var API_BASE = params.get('apiBase') || 'https://api.coingecko.com/api/v3';
  var SOL_RPC = params.get('solRpc') || 'https://api.mainnet-beta.solana.com';
  var STORAGE_KEY = 'coinplain-holdings-v1';
  var REFRESH_MS = 3 * 60 * 1000;

  var coinsById = {};      // id -> markets entry
  var topCoins = [];       // markets entries, top 100 by market cap
  var solanaCoins = [];    // markets entries, solana-ecosystem
  var holdings = loadHoldings();
  var connectedAddress = null;

  var $ = function (id) { return document.getElementById(id); };

  /* ---------- plain-words helpers ---------- */

  function money(n) {
    if (n === null || n === undefined || isNaN(n)) return '$0';
    var abs = Math.abs(n);
    var opts = { style: 'currency', currency: 'USD' };
    if (abs >= 1000) { opts.minimumFractionDigits = 0; opts.maximumFractionDigits = 0; }
    else if (abs >= 1) { opts.minimumFractionDigits = 2; opts.maximumFractionDigits = 2; }
    else if (abs >= 0.01) { opts.minimumFractionDigits = 4; opts.maximumFractionDigits = 4; }
    else { opts.minimumFractionDigits = 6; opts.maximumFractionDigits = 6; }
    return n.toLocaleString('en-GB', opts);
  }

  function amountText(n) {
    if (n === null || n === undefined || isNaN(n)) return '0';
    return n.toLocaleString('en-GB', { maximumFractionDigits: 8 });
  }

  // How a coin moved in the last 24 hours, in plain words.
  function changeWords(pct, usdChange) {
    if (pct === null || pct === undefined || isNaN(pct)) return { text: 'No change data yet.', cls: 'flat-text', dir: 0 };
    var p = Math.abs(pct);
    if (p < 0.05) return { text: 'About the same as yesterday.', cls: 'flat-text', dir: 0 };
    var dir = pct > 0 ? 'up' : 'down';
    var cls = pct > 0 ? 'up-text' : 'down-text';
    var usdBit = '';
    if (usdChange !== null && usdChange !== undefined && !isNaN(usdChange) && Math.abs(usdChange) >= 0.01) {
      usdBit = ' ' + dir + ' ' + money(Math.abs(usdChange)) + ' in value';
    }
    return { text: 'It went ' + dir + ' about ' + p.toFixed(1) + '% today.' + usdBit, cls: cls, dir: pct > 0 ? 1 : -1 };
  }

  function yesterdayValue(value, pct) {
    if (pct === null || pct === undefined || isNaN(pct)) return value;
    return value / (1 + pct / 100);
  }

  /* ---------- CoinGecko ---------- */

  function cg(path) {
    return fetch(API_BASE + path, { headers: { Accept: 'application/json' } })
      .then(function (res) {
        if (!res.ok) throw new Error('CoinGecko returned ' + res.status);
        return res.json();
      });
  }

  function loadMarkets() {
    return Promise.all([
      cg('/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=100&page=1&price_change_percentage=24h'),
      cg('/coins/markets?vs_currency=usd&category=solana-ecosystem&order=market_cap_desc&per_page=50&page=1&price_change_percentage=24h')
    ]).then(function (results) {
      topCoins = results[0] || [];
      solanaCoins = results[1] || [];
      coinsById = {};
      topCoins.concat(solanaCoins).forEach(function (c) { coinsById[c.id] = c; });
    });
  }

  /* ---------- holdings ---------- */

  function loadHoldings() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(function (h) { return h && h.id && typeof h.amount === 'number' && h.amount > 0; });
    } catch (e) { return []; }
  }

  function saveHoldings() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(holdings)); } catch (e) { /* storage full or blocked, keep going */ }
  }

  function holdingValue(h) {
    var coin = coinsById[h.id];
    if (!coin) return null;
    var value = h.amount * coin.current_price;
    var yday = yesterdayValue(value, coin.price_change_percentage_24h);
    return { coin: coin, value: value, change: value - yday };
  }

  function renderHoldings() {
    var box = $('holdings');
    if (!topCoins.length) { box.innerHTML = '<p class="muted">Loading prices&hellip;</p>'; return; }

    if (!holdings.length) {
      box.innerHTML = '<p class="muted">Nothing here yet. Add a coin below, or tap "Try an example" to see how it works.</p>';
      $('holdings-note').textContent = '';
      return;
    }

    var rows = '';
    var total = 0;
    var totalChange = 0;
    holdings.forEach(function (h, i) {
      var hv = holdingValue(h);
      if (!hv) return;
      total += hv.value;
      totalChange += hv.change;
      var w = changeWords(hv.coin.price_change_percentage_24h, hv.change);
      rows += '<tr>'
        + '<td><span class="coin-cell"><span class="coin-icon" aria-hidden="true">' + escapeHtml(hv.coin.symbol.slice(0, 3)) + '</span>'
        + '<span><span class="coin-name">' + escapeHtml(hv.coin.name) + '</span><br><span class="coin-symbol">' + escapeHtml(hv.coin.symbol.toUpperCase()) + ' &middot; ' + money(hv.coin.current_price) + ' each</span></span></span></td>'
        + '<td class="num"><input class="amount-input" type="number" min="0" step="any" inputmode="decimal" data-index="' + i + '" value="' + h.amount + '" aria-label="Amount of ' + escapeHtml(hv.coin.name) + ' you hold"></td>'
        + '<td class="num"><strong>' + money(hv.value) + '</strong><span class="value-words">' + escapeHtml(w.text) + '</span></td>'
        + '<td class="num"><span class="' + w.cls + '">' + (hv.change >= 0 ? '+' : '') + money(hv.change) + '</span></td>'
        + '<td class="num"><button class="remove-btn" data-index="' + i + '">Remove</button></td>'
        + '</tr>';
    });
    rows += '<tr class="total-row"><td>Total</td><td></td><td class="num">' + money(total) + '</td>'
      + '<td class="num"><span class="' + (totalChange >= 0 ? 'up-text' : 'down-text') + '">' + (totalChange >= 0 ? '+' : '') + money(totalChange) + ' today</span></td><td></td></tr>';

    box.innerHTML = '<table class="holdings-table"><thead><tr>'
      + '<th>Coin</th><th class="num">You hold</th><th class="num">Worth now</th><th class="num">Change today</th><th></th>'
      + '</tr></thead><tbody>' + rows + '</tbody></table>';
    $('holdings-note').textContent = 'Prices refresh every 3 minutes, or tap "Refresh prices". Change today is worked out from the live 24 hour price move.';
  }

  function renderSummary() {
    var totalEl = $('total-line');
    var changeEl = $('change-line');
    var summaryEl = $('summary-line');

    if (!holdings.length) {
      totalEl.textContent = 'Add the coins you hold below and CoinPlain will tell you what they are worth.';
      changeEl.textContent = '';
      summaryEl.textContent = '';
      return;
    }

    var total = 0;
    var totalChange = 0;
    var best = null;
    var worst = null;
    var biggest = null;
    holdings.forEach(function (h) {
      var hv = holdingValue(h);
      if (!hv) return;
      total += hv.value;
      totalChange += hv.change;
      if (!best || hv.change > best.change) best = hv;
      if (!worst || hv.change < worst.change) worst = hv;
      if (!biggest || hv.value > biggest.value) biggest = hv;
    });

    if (total === 0) {
      totalEl.textContent = 'Your holdings are worth about $0 right now.';
      changeEl.textContent = '';
      summaryEl.textContent = '';
      return;
    }

    var ydayTotal = total - totalChange;
    var pct = ydayTotal > 0 ? (totalChange / ydayTotal) * 100 : 0;

    totalEl.textContent = 'Your crypto is worth ' + money(total) + '.';
    if (Math.abs(totalChange) < 0.01 && Math.abs(pct) < 0.05) {
      changeEl.textContent = 'That is about the same as yesterday.';
    } else if (totalChange >= 0) {
      changeEl.innerHTML = 'That is <span class="up">' + money(totalChange) + ' more than yesterday</span>, about ' + Math.abs(pct).toFixed(1) + '% up.';
    } else {
      changeEl.innerHTML = 'That is <span class="down">' + money(Math.abs(totalChange)) + ' less than yesterday</span>, about ' + Math.abs(pct).toFixed(1) + '% down.';
    }

    var bits = [];
    if (biggest) {
      bits.push('Your biggest holding is ' + biggest.coin.name + ', worth ' + money(biggest.value) + ', about ' + Math.round((biggest.value / total) * 100) + '% of everything you hold.');
    }
    if (best && best.change > 0.01) {
      bits.push(best.coin.name + ' did the best today, up ' + money(best.change) + '.');
    }
    if (worst && worst.change < -0.01 && worst !== best) {
      bits.push(worst.coin.name + ' fell the most, down ' + money(Math.abs(worst.change)) + '.');
    }
    summaryEl.textContent = bits.join(' ');
  }

  /* ---------- picker and converter ---------- */

  function fillSelect(select, list) {
    select.innerHTML = '';
    list.forEach(function (c) {
      var opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = c.name + ' (' + c.symbol.toUpperCase() + ')';
      select.appendChild(opt);
    });
  }

  function renderPickers() {
    var pick = topCoins.slice(0, 50);
    fillSelect($('add-coin'), pick);
    fillSelect($('check-coin'), pick);
    if (coinsById['bitcoin']) $('check-coin').value = 'bitcoin';
  }

  function renderConverter() {
    var result = $('check-result');
    var coin = coinsById[$('check-coin').value];
    var amount = parseFloat($('check-amount').value);
    if (!coin) { result.textContent = 'Pick a coin first.'; return; }
    if (isNaN(amount) || amount <= 0) { result.textContent = 'Type an amount above zero.'; return; }
    var value = amount * coin.current_price;
    var yday = yesterdayValue(value, coin.price_change_percentage_24h);
    var change = value - yday;
    var w = changeWords(coin.price_change_percentage_24h, change);
    var changeBit = '';
    if (w.dir > 0) changeBit = ' That is ' + money(change) + ' more than yesterday.';
    else if (w.dir < 0) changeBit = ' That is ' + money(Math.abs(change)) + ' less than yesterday.';
    else changeBit = ' That is about the same as yesterday.';
    result.innerHTML = '<span class="big">' + amountText(amount) + ' ' + escapeHtml(coin.symbol.toUpperCase()) + ' is worth ' + money(value) + ' right now.</span><br>'
      + 'One ' + escapeHtml(coin.name) + ' costs ' + money(coin.current_price) + '. ' + escapeHtml(w.text) + changeBit;
  }

  /* ---------- Solana corner ---------- */

  // Stablecoins, pegged dollars and tokenised funds do not belong in a
  // plain-words list of Solana tokens that move. Match on the name and
  // symbol together so variants like USYC, USDG and USDY are caught too.
  function isStableOrWrapped(c) {
    var hay = (c.name + ' ' + c.symbol).toLowerCase();
    var keywords = ['usd', 'dollar', 'tether', 'stable', 'wrapped', 'circle', 'usyc', 'usdg', 'usdy', 'pyusd', 'usde', 'fdusd', 'tusd', 'dai'];
    for (var i = 0; i < keywords.length; i++) {
      if (hay.indexOf(keywords[i]) !== -1) return true;
    }
    return false;
  }

  function renderSolana() {
    var box = $('solana-list');
    if (!solanaCoins.length) { box.innerHTML = '<p class="muted">Loading Solana tokens&hellip;</p>'; return; }
    var shown = solanaCoins.filter(function (c) { return !isStableOrWrapped(c); }).slice(0, 6);
    var html = '';
    shown.forEach(function (c) {
      var w = changeWords(c.price_change_percentage_24h, null);
      html += '<div class="token-row"><span><span class="token-name">' + escapeHtml(c.name) + '</span> <span class="muted small">' + escapeHtml(c.symbol.toUpperCase()) + '</span></span>'
        + '<span class="token-price">' + money(c.current_price) + '</span>'
        + '<span class="' + w.cls + '">' + escapeHtml(w.text) + '</span></div>';
    });
    box.innerHTML = html;
  }

  /* ---------- popular coins ---------- */

  function renderPopular() {
    var box = $('popular-list');
    if (!topCoins.length) { box.innerHTML = '<p class="muted">Loading popular coins&hellip;</p>'; return; }
    var html = '';
    topCoins.slice(0, 10).forEach(function (c, i) {
      var w = changeWords(c.price_change_percentage_24h, null);
      html += '<div class="token-row"><span><strong>' + (i + 1) + '.</strong> <span class="token-name">' + escapeHtml(c.name) + '</span> <span class="muted small">' + escapeHtml(c.symbol.toUpperCase()) + '</span></span>'
        + '<span class="token-price">' + money(c.current_price) + '</span>'
        + '<span class="' + w.cls + '">' + escapeHtml(w.text) + '</span></div>';
    });
    box.innerHTML = html;
  }

  /* ---------- Solana wallet ---------- */

  function solanaRpc(method, params) {
    return fetch(SOL_RPC, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: method, params: params })
    }).then(function (res) {
      if (!res.ok) throw new Error('Solana RPC returned ' + res.status);
      return res.json();
    }).then(function (json) {
      if (json.error) throw new Error(json.error.message || 'Solana RPC error');
      return json.result;
    });
  }

  function showSolBalance(address, label) {
    var line = $('wallet-line');
    line.textContent = 'Checking ' + label + '...';
    var sol = coinsById['solana'];
    return solanaRpc('getBalance', [address]).then(function (result) {
      var lamports = result && typeof result.value === 'number' ? result.value : 0;
      var solAmount = lamports / 1e9;
      if (!sol) {
        line.textContent = label + ' holds ' + amountText(solAmount) + ' SOL.';
        return;
      }
      if (solAmount < 0.000001) {
        line.innerHTML = '<strong>' + escapeHtml(label) + ' holds 0 SOL.</strong>'
          + ' <span class="muted small">SOL costs ' + money(sol.current_price) + ' each. Data by CoinGecko.</span>';
        return;
      }
      var value = solAmount * sol.current_price;
      var yday = yesterdayValue(value, sol.price_change_percentage_24h);
      var change = value - yday;
      var w = changeWords(sol.price_change_percentage_24h, change);
      var changeBit = w.dir > 0 ? ' That is ' + money(change) + ' more than yesterday.'
        : w.dir < 0 ? ' That is ' + money(Math.abs(change)) + ' less than yesterday.'
        : ' That is about the same as yesterday.';
      line.innerHTML = '<strong>' + escapeHtml(label) + ' holds ' + amountText(solAmount) + ' SOL, worth ' + money(value) + '.</strong>' + escapeHtml(changeBit)
        + ' <span class="muted small">SOL costs ' + money(sol.current_price) + ' each. Data by CoinGecko.</span>';
    }).catch(function (err) {
      line.textContent = 'Could not read that wallet: ' + err.message + ' Check the address and try again.';
    });
  }

  function connectPhantom() {
    var line = $('wallet-line');
    var provider = window.solana;
    if (!provider || !provider.isPhantom) {
      line.textContent = 'No Phantom wallet found in this browser. Install Phantom, or paste a Solana address above to look it up instead.';
      return;
    }
    provider.connect().then(function (resp) {
      connectedAddress = resp.publicKey.toString();
      $('wallet-address').value = connectedAddress;
      return showSolBalance(connectedAddress, 'Your wallet');
    }).catch(function (err) {
      line.textContent = 'Phantom did not connect: ' + (err && err.message ? err.message : 'connection cancelled') + '.';
    });
  }

  /* ---------- refresh ---------- */

  function renderAll() {
    renderHoldings();
    renderSummary();
    renderPickers();
    renderConverter();
    renderSolana();
    renderPopular();
  }

  function refresh() {
    var pill = $('data-pill');
    pill.textContent = 'Updating prices…';
    pill.classList.remove('error');
    return loadMarkets().then(function () {
      renderAll();
      pill.textContent = 'Live data';
      var now = new Date();
      $('last-updated').textContent = 'Prices updated ' + now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    }).catch(function (err) {
      pill.textContent = 'Could not reach CoinGecko';
      pill.classList.add('error');
      $('holdings').innerHTML = '<p class="muted">CoinGecko did not answer (' + escapeHtml(err.message) + '). Check your connection and tap "Refresh prices".</p>';
    });
  }

  /* ---------- helpers ---------- */

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  /* ---------- events ---------- */

  $('add-btn').addEventListener('click', function () {
    var id = $('add-coin').value;
    var amount = parseFloat($('add-amount').value);
    if (!id || isNaN(amount) || amount <= 0) {
      $('holdings-note').textContent = 'Pick a coin and type an amount above zero first.';
      return;
    }
    var existing = holdings.find(function (h) { return h.id === id; });
    if (existing) existing.amount += amount;
    else holdings.push({ id: id, amount: amount });
    saveHoldings();
    $('add-amount').value = '';
    $('holdings-note').textContent = '';
    renderHoldings();
    renderSummary();
  });

  $('holdings').addEventListener('input', function (e) {
    var input = e.target;
    if (!input.classList.contains('amount-input')) return;
    var i = parseInt(input.getAttribute('data-index'), 10);
    var amount = parseFloat(input.value);
    if (isNaN(amount) || amount < 0) return;
    holdings[i].amount = amount;
    saveHoldings();
    renderSummary();
    // Update the row value without rebuilding the table, so the input keeps focus.
    var hv = holdingValue(holdings[i]);
    if (hv) {
      var row = input.closest('tr');
      var cells = row.querySelectorAll('td');
      var w = changeWords(hv.coin.price_change_percentage_24h, hv.change);
      cells[2].innerHTML = '<strong>' + money(hv.value) + '</strong><span class="value-words">' + escapeHtml(w.text) + '</span>';
      cells[3].innerHTML = '<span class="' + w.cls + '">' + (hv.change >= 0 ? '+' : '') + money(hv.change) + '</span>';
      var totalRow = boxTotalRow();
      if (totalRow) {
        var total = 0, totalChange = 0;
        holdings.forEach(function (h) { var v = holdingValue(h); if (v) { total += v.value; totalChange += v.change; } });
        totalRow.querySelectorAll('td')[2].textContent = money(total);
        totalRow.querySelectorAll('td')[3].innerHTML = '<span class="' + (totalChange >= 0 ? 'up-text' : 'down-text') + '">' + (totalChange >= 0 ? '+' : '') + money(totalChange) + ' today</span>';
      }
    }
  });

  function boxTotalRow() {
    var rows = document.querySelectorAll('#holdings .holdings-table tr.total-row');
    return rows.length ? rows[0] : null;
  }

  $('holdings').addEventListener('click', function (e) {
    var btn = e.target;
    if (!btn.classList.contains('remove-btn')) return;
    var i = parseInt(btn.getAttribute('data-index'), 10);
    holdings.splice(i, 1);
    saveHoldings();
    renderHoldings();
    renderSummary();
  });

  $('example-btn').addEventListener('click', function () {
    holdings = [
      { id: 'bitcoin', amount: 0.05 },
      { id: 'ethereum', amount: 1.5 },
      { id: 'solana', amount: 40 }
    ].filter(function (h) { return coinsById[h.id]; });
    saveHoldings();
    renderHoldings();
    renderSummary();
  });

  $('clear-btn').addEventListener('click', function () {
    holdings = [];
    saveHoldings();
    renderHoldings();
    renderSummary();
  });

  $('check-btn').addEventListener('click', renderConverter);
  $('check-coin').addEventListener('change', renderConverter);
  $('check-amount').addEventListener('input', renderConverter);

  $('refresh-btn').addEventListener('click', function () { refresh(); });

  $('connect-wallet').addEventListener('click', connectPhantom);

  $('lookup-btn').addEventListener('click', function () {
    var address = $('wallet-address').value.trim();
    if (!address) {
      $('wallet-line').textContent = 'Paste a Solana address first.';
      return;
    }
    connectedAddress = address;
    showSolBalance(address, 'This wallet');
  });

  /* ---------- start ---------- */

  refresh();
  setInterval(refresh, REFRESH_MS);
})();
