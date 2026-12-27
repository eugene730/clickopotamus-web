/* Clickopotamus: local sign-in, free-plan limits, upgrade screen, AI agents picker and the template image maker.
   Everything is stored on this device (SQLite in the Android app, localStorage in a browser).
   No real payments: "Upgrade" leads to a request to Minds On Fire, who set prices. */
(function () {
  'use strict';
  var C = window.Clickopotamus; if (!C) return;
  var el = C.el, state = C.state;
  function $(s) { return document.querySelector(s); }

  var FREE_LEADS = 50, FREE_PRO = 3;
  state.usage = state.usage && typeof state.usage === 'object' ? state.usage : {};
  ['leads', 'pro', 'images'].forEach(function (k) { state.usage[k] = Math.max(0, Number(state.usage[k]) || 0); });
  state.agent = typeof state.agent === 'string' ? state.agent : 'auto';
  if (state.user && (typeof state.user !== 'object' || typeof state.user.name !== 'string' || typeof state.user.email !== 'string')) { state.user = null; state.session = false; }

  // ---------- sign-in (asked for only when needed: using the AI, exporting, sending a request) ----------
  var pending = null;
  function signedIn() { return !!(state.user && state.session); }
  function openGate(reason, then) {
    pending = then || null;
    $('#gTitle').textContent = reason ? 'Sign in to ' + reason : 'Sign in';
    $('#gSub').textContent = 'Free. It takes a few seconds, and your details stay on this device.';
    $('#gName').value = (state.user && state.user.name) || state.contact.name || '';
    $('#gEmail').value = (state.user && state.user.email) || '';
    $('#gErr').textContent = '';
    $('#gate').hidden = false;
    setTimeout(function () { ($('#gName').value ? $('#gEmail') : $('#gName')).focus(); }, 50);
  }
  function closeGate() { $('#gate').hidden = true; pending = null; }
  // returns true if signed in; otherwise opens sign-in and runs `then` after success
  function require(reason, then) {
    if (signedIn()) return true;
    openGate(reason, then); return false;
  }
  $('#gForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var name = $('#gName').value.trim(), email = $('#gEmail').value.trim(), err = $('#gErr');
    if (!name) { err.textContent = 'Please add your name.'; return; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { err.textContent = 'Please check your email address.'; return; }
    var isNew = !state.user || state.user.email.toLowerCase() !== email.toLowerCase();
    state.user = { name: name, email: email, created: isNew ? Date.now() : state.user.created };
    state.session = true;
    if (!state.contact.name) state.contact.name = name;
    C.save(); if (C.flush) C.flush();
    var then = pending; $('#gate').hidden = true; pending = null;
    renderAccount(); renderAgents(); C.toast(isNew ? 'Welcome, ' + name.split(' ')[0] : 'Signed in');
    if (then) then();
  });
  $all('#gForm .social').forEach(function (b) {
    b.addEventListener('click', function () { $('#gErr').textContent = b.dataset.provider + ' sign-in is coming soon. Use your email for now.'; });
  });
  $('#gLater').addEventListener('click', closeGate);
  $('#gate').addEventListener('click', function (e) { if (e.target.id === 'gate') closeGate(); });
  $('#signIn').addEventListener('click', function () { openGate('', null); });
  $('#signOut').addEventListener('click', function () { state.session = false; C.save(); renderAccount(); renderAgents(); C.toast('Signed out'); });
  function $all(s) { return Array.prototype.slice.call(document.querySelectorAll(s)); }

  function renderAccount() {
    var u = signedIn() ? state.user : null;
    $('#meName').textContent = u ? u.name : 'Free plan';
    $('#signIn').hidden = !!u; $('#signOut').hidden = !u;
    var left = Math.max(0, FREE_LEADS - state.usage.leads);
    $('#mePlan').textContent = (u ? 'Free plan · ' : '') + left + ' free leads left';
    var m = $('#leadMeter');
    if (m) {
      var used = Math.min(FREE_LEADS, state.usage.leads);
      m.innerHTML = '';
      m.appendChild(el('div', { class: 'meter-bar' }, [el('i', { style: 'width:' + (used / FREE_LEADS * 100) + '%' })]));
      m.appendChild(el('span', { text: used + ' of ' + FREE_LEADS + ' free leads used' }));
    }
  }

  // ---------- limits and upgrade screen ----------
  var WALL = {
    leads: ['You have used your 50 free leads', 'Upgrade to keep finding leads, with more searches and exports.'],
    pro: ['Pro agents need an upgrade', 'You have used your ' + FREE_PRO + ' free Pro runs. Upgrade for app building and deep research.']
  };
  function paywall(kind) {
    $('#pwTitle').textContent = WALL[kind][0];
    $('#pwText').textContent = WALL[kind][1];
    $('#paywall').dataset.kind = kind;
    $('#paywall').hidden = false;
  }
  $('#pwClose').addEventListener('click', function () { $('#paywall').hidden = true; });
  $('#paywall').addEventListener('click', function (e) { if (e.target.id === 'paywall') $('#paywall').hidden = true; });
  $('#pwGo').addEventListener('click', function () {
    var kind = $('#paywall').dataset.kind;
    var line = kind === 'leads' ? 'I would like to upgrade Clickopotamus for more leads.' : 'I would like to upgrade Clickopotamus for Pro agents (app building and research).';
    var need = $('#cNeed');
    if (need.value.indexOf(line) < 0) need.value = (need.value ? need.value + '\n' : '') + line;
    state.contact.need = need.value; C.save();
    $('#paywall').hidden = true; C.showTab('build');
  });

  function allowLeads(n) {
    var left = FREE_LEADS - state.usage.leads;
    if (left <= 0) { paywall('leads'); return 0; }
    return Math.min(n, left);
  }
  function useLeads(n) { state.usage.leads += n; C.save(); renderAccount(); if (state.usage.leads >= FREE_LEADS) setTimeout(function () { paywall('leads'); }, 600); }
  function usePro() {
    if (state.usage.pro >= FREE_PRO) { paywall('pro'); return false; }
    state.usage.pro++; C.save(); return true;
  }

  // ---------- agents ----------
  var AGENTS = [
    { id: 'live', name: 'Live AI', desc: 'Real AI on your own account (ChatGPT, Claude, Gemini)', live: true },
    { id: 'auto', name: 'Auto', desc: 'Picks the right agent for you' },
    { id: 'writer', name: 'Writer', desc: 'Emails, texts and replies' },
    { id: 'summary', name: 'Summariser', desc: 'Main points from any text' },
    { id: 'leads', name: 'Lead agent', desc: 'Finds businesses to contact' },
    { id: 'image', name: 'Image maker', desc: 'Branded images for posts' },
    { id: 'app', name: 'App builder', desc: 'Plans an app for your business', pro: true },
    { id: 'research', name: 'Research', desc: 'A research plan with sources to check', pro: true }
  ];
  function renderAgents() {
    var box = $('#agents'); box.innerHTML = '';
    var live = C.liveAi && C.liveAi.available;
    if (state.agent === 'live' && C.liveAi && !live) state.agent = 'auto';   // live-ai.js loads after this file
    if (C.liveAi) C.liveAi.show(state.agent === 'live' && signedIn());
    var MAIN = ['live', 'auto', 'writer'], showAll = !!renderAgents.all || MAIN.indexOf(state.agent) < 0;
    AGENTS.forEach(function (a) {
      if (a.live && !live) return;
      if (!showAll && MAIN.indexOf(a.id) < 0) return;
      box.appendChild(el('button', { type: 'button', class: 'agent' + (state.agent === a.id ? ' on' : ''), title: a.desc, 'aria-pressed': String(state.agent === a.id),
        onclick: function () {
          if (a.live && !require('use Live AI', function () { state.agent = 'live'; C.save(); renderAgents(); })) return;
          state.agent = a.id; C.save(); renderAgents();
          if (!a.live) { $('#chatIn').placeholder = placeholder(a.id); $('#chatIn').focus(); }
        } },
        [a.name, a.pro ? el('small', { text: 'Pro' }) : null, a.live ? el('small', { class: 'live-tag', text: 'Beta' }) : null]));
    });
    if (!showAll) box.appendChild(el('button', { type: 'button', class: 'agent more-agents', 'aria-expanded': 'false', text: 'More agents', onclick: function () { renderAgents.all = true; renderAgents(); } }));
    $('#chatIn').placeholder = placeholder(state.agent);
  }
  function placeholder(id) {
    return {
      live: 'Ask anything',
      auto: 'e.g. Write a follow-up for a quote I sent last week',
      writer: 'What should I write? e.g. A reminder for an unpaid invoice',
      summary: 'Paste the text to summarise',
      leads: 'e.g. Find roofing companies in Hamilton',
      image: 'Type the words for your image, e.g. Winter furnace check, book now',
      app: 'Describe the app, e.g. Booking and invoices for my cleaning company',
      research: 'What should I research? e.g. Problems small HVAC shops have with scheduling'
    }[id];
  }

  // ---------- image maker (template graphics on canvas) ----------
  var LOGO = new Image(); LOGO.src = window.CLK_LOGO || '';
  function wrap(ctx, text, maxW) {
    var words = text.split(/\s+/), lines = [], line = '';
    words.forEach(function (w) { var t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; });
    if (line) lines.push(line); return lines;
  }
  function makeImage(text) {
    var clean = text.replace(/^\s*(make|create|generate|design)\s+(me\s+)?(an?\s+)?(image|picture|poster|post|graphic|banner)\s*(for|of|about|saying|that says|:)?\s*/i, '').trim() || 'Your message here';
    var parts = clean.split(/\s*[.,:;!\u2013\u2014-]\s+/);
    var head = parts[0], sub = parts.slice(1).join('. ');
    var styles = [['#13315C', '#FFFFFF', '#9DB9E0'], ['#1E5AA8', '#FFFFFF', '#D3E2F6'], ['#FFFFFF', '#13315C', '#1E5AA8']];
    var st = styles[(state.usage.images || 0) % styles.length];
    var c = document.createElement('canvas'); c.width = 1080; c.height = 1080;
    var x = c.getContext('2d');
    x.fillStyle = st[0]; x.fillRect(0, 0, 1080, 1080);
    x.fillStyle = st[2]; x.globalAlpha = .18; x.beginPath(); x.arc(940, 160, 300, 0, 7); x.fill(); x.globalAlpha = 1;
    x.fillStyle = st[2]; x.fillRect(90, 300, 120, 10);
    x.fillStyle = st[1]; x.font = '700 92px system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif';
    var lines = wrap(x, head, 900).slice(0, 5), y = 420;
    lines.forEach(function (l) { x.fillText(l, 90, y); y += 104; });
    if (sub) {
      x.fillStyle = st[2]; x.font = '400 46px system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif';
      wrap(x, sub, 900).slice(0, 3).forEach(function (l) { y += 10; x.fillText(l, 90, y); y += 56; });
    }
    try {
      if (st[0] === '#FFFFFF') { x.globalAlpha = 1; }
      if (LOGO.complete && LOGO.naturalWidth && st[0] !== '#FFFFFF') x.drawImage(LOGO, 90, 900, 90, 90);
    } catch (e) { /* logo optional */ }
    x.fillStyle = st[1]; x.globalAlpha = .85; x.font = '600 36px system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif';
    x.fillText(state.contact.biz || (state.user && state.user.name) || 'Your business', st[0] !== '#FFFFFF' ? 200 : 90, 958);
    x.globalAlpha = 1;
    state.usage.images = (state.usage.images || 0) + 1; C.save();
    return c.toDataURL('image/png');
  }
  function saveImage(url) {
    if (C.native && window.AndroidDB.saveImage) { C.toast(window.AndroidDB.saveImage(url.split(',')[1], 'clickopotamus-' + Date.now() + '.png')); return; }
    if (C.framed) { C.toast('Downloads are blocked here: right-click or long-press the image to save it'); return; }
    var a = el('a', { href: url, download: 'clickopotamus-image.png' }); document.body.appendChild(a); a.click(); a.remove();
  }

  // ---------- Pro agent replies (rule-based demo) ----------
  function appPlan(q) {
    var t = q.toLowerCase();
    var screens = ['Home with today\'s jobs', 'Customers', 'Bookings calendar', 'Quotes and invoices', 'Settings'];
    var data = ['Customers (name, phone, address)', 'Jobs (date, service, status)', 'Invoices (amount, due date, paid)'];
    var autos = ['Booking confirmation text', 'Day-before reminder', 'Overdue invoice reminder'];
    if (/clean/.test(t)) { screens.splice(2, 0, 'Cleaning checklists'); data.push('Checklists (rooms, tasks, photos)'); }
    if (/stock|inventory|shop|store|retail/.test(t)) { screens.splice(1, 0, 'Stock'); data.push('Products (name, units left, reorder level)'); autos.push('Low-stock alert'); }
    if (/deposit|balance|owe/.test(t)) { data.push('Payments (deposit, balance owed)'); autos.push('Balance-due reminder'); }
    if (/staff|team|crew/.test(t)) { screens.push('Team schedule'); data.push('Staff (name, role, hours)'); }
    return 'App plan\n\nScreens:\n' + screens.map(function (s) { return '• ' + s; }).join('\n') +
      '\n\nData it keeps:\n' + data.map(function (s) { return '• ' + s; }).join('\n') +
      '\n\nAutomations:\n' + autos.map(function (s) { return '• ' + s; }).join('\n') +
      '\n\nWorks offline and syncs when connected. Minds On Fire can build this for you.';
  }
  function research(q) {
    var topic = q.replace(/^\s*(research|look into|find out about)\s*/i, '').trim();
    return 'Research plan: ' + topic + '\n\nQuestions to answer:\n• Who has this problem, and how often?\n• What do they use today, and what do they dislike about it?\n• What does the problem cost them in time or lost jobs?\n• What would they need to see to switch?\n\nWhere to look:\n• Trade association reports and member surveys\n• Reddit and Facebook groups for the trade (read the questions people ask)\n• Reviews of the tools they use now\n• Job ads that describe the work\n\nCheck every source and date before you use a fact.';
  }

  // called by more.js for each message; returns true if handled here
  function route(q, t) {
    var chat = C.chat, a = state.agent;
    if (a === 'auto') {
      if (/\b(image|picture|poster|graphic|banner|flyer)\b/.test(t)) a = 'image';
      else if (/\b(build|make|create|design)\b.*\bapp\b|\bapp (for|that)\b/.test(t)) a = 'app';
      else if (/^\s*research\b/.test(t)) a = 'research';
      else return false;
    }
    if (a === 'writer') { chat.draft(q); return true; }
    if (a === 'summary') { chat.summarise(q); return true; }
    if (a === 'leads') { chat.findLeads(q); return true; }
    if (a === 'image') {
      var url = makeImage(q);
      var img = el('img', { src: url, alt: 'Generated image', class: 'gen' });
      chat.say('bot', 'Here is your image (1080 × 1080, ready for social posts).', [img, chat.actions([
        el('button', { class: 'btn primary sm', type: 'button', text: 'Save image', onclick: function () { saveImage(url); } }),
        el('button', { class: 'btn ghost sm', type: 'button', text: 'Try another style', onclick: function () { route(q, t); } })])]);
      return true;
    }
    if (a === 'app' || a === 'research') {
      if (!usePro()) { chat.say('bot', 'Pro agents need an upgrade to keep going.'); return true; }
      var left = FREE_PRO - state.usage.pro;
      var text = a === 'app' ? appPlan(q) : research(q);
      chat.say('bot', text + '\n\n(' + left + ' free Pro run' + (left === 1 ? '' : 's') + ' left)', [chat.actions([chat.copyBtn(text),
        el('button', { class: 'btn ghost sm', type: 'button', 'data-tab': 'build', text: 'Ask Minds On Fire to build it' })])]);
      return true;
    }
    return false;
  }

  C.account = { allowLeads: allowLeads, useLeads: useLeads, paywall: paywall, route: route, render: renderAccount,
    require: require, signedIn: signedIn, renderAgents: renderAgents, FREE_LEADS: FREE_LEADS };
  renderAgents();
  renderAccount();
})();
