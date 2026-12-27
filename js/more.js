/* Clickopotamus v2 screens: home store teaser, lead finder (demo data), AI helper (pre-written), app store.
   Nothing here searches the internet, calls an AI model or takes payment. */
(function () {
  'use strict';
  var C = window.Clickopotamus; if (!C) return;
  var el = C.el;
  function $(s) { return document.querySelector(s); }

  // ---------- app store ----------
  var APPS = [
    { id: 'site-desk', name: 'Site Desk', who: 'Contractors and estimators',
      desc: 'Plan takeoff, estimates, scope notes to RFIs, a coordination log and weekly reports in one place.',
      sample: 'https://eugene730.github.io/site-desk/' },
    { id: 'home-services', name: 'Home Services Website', who: 'HVAC, plumbing and electrical shops',
      desc: 'A fast, mobile-friendly site with online booking, callback requests, missed-call text-back and maintenance plan sign-ups.' },
    { id: 'analyzer', name: 'Clickopotamus Analyzer', who: 'Any small team',
      desc: 'Find the repeated work in your week and rank what is worth automating.', tab: 'analyze' }
  ];
  function appCard(a) {
    var actions = [];
    if (a.sample) actions.push(el('a', { class: 'btn ghost sm', href: a.sample, target: '_blank', rel: 'noopener', text: 'Try sample' }));
    if (a.tab) actions.push(el('button', { class: 'btn ghost sm', 'data-tab': a.tab, text: 'Try it' }));
    actions.push(el('button', { class: 'btn primary sm', text: 'Request access', onclick: function () { request(a); } }));
    return el('div', { class: 'app-card' }, [
      el('div', { class: 'app-head' }, [el('img', { src: 'assets/logo.png?v=3', alt: '', width: '28', height: '28' }), el('div', null, [el('b', { text: a.name }), el('small', { text: a.who })])]),
      el('p', { text: a.desc }),
      el('div', { class: 'price', text: 'Price set by Minds On Fire' }),
      el('div', { class: 'row gap wrap-row' }, actions)
    ]);
  }
  function request(a) {
    var need = $('#cNeed');
    var line = 'I would like my own copy of ' + a.name + '.';
    if (need.value.indexOf(line) < 0) need.value = (need.value ? need.value + '\n' : '') + line;
    C.state.contact.need = need.value; C.save();
    C.showTab('build'); C.toast(a.name + ' added to your request');
  }
  function renderStore() {
    var g = $('#storeGrid'); g.innerHTML = '';
    APPS.forEach(function (a) { g.appendChild(appCard(a)); });
  }

  // ---------- lead finder (fictional demo data) ----------
  var PREFIX = ['Maple', 'Northgate', 'Riverside', 'Summit', 'Lakeshore', 'Oakridge', 'Cedar', 'Pioneer', 'Harbour', 'Westview', 'Keystone', 'Bluewater'];
  var SIGNALS = ['No online booking on site', 'Site not mobile-friendly', 'Hiring an office coordinator', 'Quote form only, no follow-up', 'Reviews mention slow callbacks', 'Site shows "Not secure"', 'Recently expanded service area', 'Template text left on site'];
  var SOURCES = ['Company website (contact page)', 'Company website (footer)', 'Business listing', 'Company website (about page)'];
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function title(s) { return s.replace(/\w\S*/g, function (w) { return w[0].toUpperCase() + w.slice(1).toLowerCase(); }); }
  function slug(s) { return s.toLowerCase().replace(/[^a-z0-9]+/g, ''); }
  var lastLeads = [];
  function search() {
    var trade = $('#lTrade').value.trim() || 'Services';
    var city = $('#lCity').value.trim() || 'Ontario';
    var size = $('#lSize').value;
    var seed = hash(trade.toLowerCase() + '|' + city.toLowerCase() + '|' + size);
    var n = 8 + seed % 5, rows = [];
    var allow = C.account ? C.account.allowLeads(n) : n;
    if (!allow) return 0;
    for (var i = 0; i < n; i++) {
      var h = hash(seed + ':' + i);
      var name = PREFIX[(seed + i * 5) % PREFIX.length] + ' ' + (trade === trade.toLowerCase() ? title(trade) : trade) + (i % 3 === 0 ? ' Ltd.' : i % 3 === 1 ? ' & Sons' : ' Co.');
      var hasEmail = h % 4 !== 0, hasPhone = h % 5 !== 0;
      rows.push({
        name: name + ' (sample)', city: title(city.split(',')[0]),
        email: hasEmail ? (['info', 'office', 'service', 'hello'][h % 4] + '@' + slug(name).slice(0, 18) + '.example') : '',
        phone: hasPhone ? '555-01' + String(10 + h % 90) : '',
        source: SOURCES[h % SOURCES.length], signal: SIGNALS[(h >>> 3) % SIGNALS.length]
      });
    }
    rows = rows.slice(0, allow);
    lastLeads = rows;
    if (C.account) C.account.useLeads(rows.length);
    var tb = $('#lTable tbody'); tb.innerHTML = '';
    rows.forEach(function (r) {
      tb.appendChild(el('tr', null, [el('td', { text: r.name, class: 'strong' }), el('td', { text: r.city, 'data-l': 'City' }),
        el('td', { text: r.email || 'Not published', 'data-l': 'Email' }), el('td', { text: r.phone || 'Not published', 'data-l': 'Phone' }),
        el('td', { text: r.source, 'data-l': 'Found on' }), el('td', { 'data-l': 'Why call' }, [el('span', { class: 'tag', text: r.signal })])]));
    });
    $('#lCount').textContent = rows.length + ' businesses for "' + trade + '" in ' + city;
    $('#lResults').hidden = false;
    return rows.length;
  }
  function exportCsv() {
    if (!lastLeads.length) return;
    if (C.account && !C.account.require('export your leads', exportCsv)) return;
    var q = function (v) { v = String(v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };   // no spreadsheet formulas
    var csv = ['business,city,published_email,published_phone,source,signal'].concat(lastLeads.map(function (r) {
      return [r.name, r.city, r.email, r.phone, r.source, r.signal].map(q).join(',');
    })).join('\n');
    if (C.native) { window.AndroidDB.shareText('sample-leads.csv', csv); return; }
    if (C.framed) { C.offerCopy('sample-leads.csv', csv); return; }
    var a = el('a', { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })), download: 'sample-leads.csv' });
    document.body.appendChild(a); a.click(); a.remove();
  }

  // ---------- AI helper (pre-written answers) ----------
  var ANSWERS = [
    { re: /quote|estimate|proposal/, tpl: 'quote', text: 'Quotes that go quiet are usually the easiest win. A follow-up two days after the quote, a second one three days later, then a task to call if there is still no reply.' },
    { re: /paid|pay|invoice|overdue|owe|chas/, tpl: 'overdue', text: 'For unpaid invoices: a polite reminder with the payment link the day it is overdue, another after five days, then the office manager gets a task to phone. You keep control of the tone.' },
    { re: /missed|call|phone|voicemail/, tpl: 'missed', text: 'A missed call can become a booking. When a call is missed, a text goes out within a minute with a booking link, the call is logged, and someone gets a task to call back.' },
    { re: /lead|enquir|inquir|website|form|new customer/, tpl: 'intake', text: 'New enquiries: send a friendly "here is what happens next" email straight away, add the lead to your tracker, and alert whoever handles sales.' },
    { re: /review|google|rating|testimonial/, tpl: 'review', text: 'Ask for a review the day after a job is done, while the customer is still happy, and mark it on their record so nobody is asked twice.' },
    { re: /report|summary|numbers|week/, tpl: 'report', text: 'A daily or weekly summary can build itself: jobs done, quotes out and invoices due, sent to you at 4 pm.' },
    { re: /photo|file|attachment|document|folder/, tpl: 'files', text: 'Incoming attachments can be saved to the right folder automatically, with supplier bills added to a "to pay" sheet.' },
    { re: /schedul|appointment|book|confirm|remind/, tpl: 'missed', text: 'Appointment reminders by text the day before can help cut no-shows. Start from the text-back template and change the trigger to fit your calendar.' }
  ];
  var SUGGEST = [
    ['Write a quote follow-up', 'Draft a quote follow-up email'],
    ['Summarise some text', 'Summarise text I paste'],
    ['Find HVAC shops in London, ON', 'Find HVAC businesses in London, ON'],
    ['Automate invoice reminders', 'Automate unpaid invoice reminders']];
  function say(who, text, extra) {
    var log = $('#chatLog');
    var bubble = el('div', { class: 'bubble' });
    String(text).split('\n').forEach(function (line, i) { if (i) bubble.appendChild(el('br')); bubble.appendChild(document.createTextNode(line)); });
    (extra || []).forEach(function (x) { bubble.appendChild(x); });
    log.appendChild(el('div', { class: 'msg ' + who }, [bubble]));
    log.hidden = false;
    $('#home').classList.add('started');
    bubble.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  function actions(list) { return el('div', { class: 'row gap wrap-row' }, list); }
  function copyBtn(text) {
    return el('button', { class: 'btn ghost sm', type: 'button', text: 'Copy', onclick: function () {
      if (C.native) { window.AndroidDB.copyText(text); C.toast('Copied'); return; }
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { C.toast('Copied'); }, function () { C.toast('Copy failed'); });
    } });
  }

  // --- task handlers (rule-based demo, no AI model) ---
  function summarise(text) {
    var clean = text.replace(/^\s*(please\s+)?(summari[sz]e|summary|tl;?dr)( this| the following)?\s*[:\-]?\s*/i, '').trim();
    var sentences = clean.replace(/\s+/g, ' ').match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [];
    if (clean.split(/\s+/).length < 25 || sentences.length < 2) {
      return say('bot', 'Paste the text you want summarised (an email, notes, a job ad) and I will pull out the main points.');
    }
    var words = clean.split(/\s+/).length;
    var key = /\b(need|must|deadline|by|cost|price|budget|problem|issue|want|looking|asap|urgent|owe|pay|due|\d)/i;
    var picked = [sentences[0]].concat(sentences.slice(1).filter(function (x) { return key.test(x); })).slice(0, 4);
    var out = 'Summary (' + words + ' words in, ' + picked.length + ' points out):\n' + picked.map(function (x) { return '• ' + x.trim(); }).join('\n');
    var asks = sentences.filter(function (x) { return /\?\s*$/.test(x.trim()); }).slice(0, 2);
    if (asks.length) out += '\n\nQuestions to answer:\n' + asks.map(function (x) { return '• ' + x.trim(); }).join('\n');
    say('bot', out, [actions([copyBtn(out)])]);
  }
  function draft(q) {
    var t = q.toLowerCase(), subject, body;
    if (/invoice|pay|overdue|owe/.test(t)) {
      subject = 'Friendly reminder: invoice due';
      body = 'Hi [Name],\n\nJust a friendly reminder that invoice [#] for [amount] was due on [date]. You can pay here: [link].\n\nIf it is already on its way, thank you, and please ignore this note.\n\nThanks,\n[Your name]';
    } else if (/review/.test(t)) {
      subject = 'How did we do?';
      body = 'Hi [Name],\n\nThanks for choosing us for [job]. If you have a minute, a short review would help other people find us: [link].\n\nThanks again,\n[Your name]';
    } else if (/missed|call/.test(t)) {
      subject = 'Sorry we missed your call';
      body = 'Hi, this is [Business]. Sorry we missed your call. Reply here with what you need, or book a time that suits you: [link].';
    } else {
      subject = 'Following up on your quote';
      body = 'Hi [Name],\n\nI wanted to check you received the quote for [job] that I sent on [date]. Happy to answer any questions or adjust anything.\n\nWould a quick call on [day] work?\n\nThanks,\n[Your name]';
    }
    var text = 'Subject: ' + subject + '\n\n' + body;
    say('bot', 'Here is a draft. Fill in the brackets before you send it:\n\n' + text, [actions([copyBtn(text),
      el('button', { class: 'btn ghost sm', type: 'button', text: 'Automate this message', onclick: function () {
        var key = /invoice|pay|overdue|owe/.test(t) ? 'overdue' : /review/.test(t) ? 'review' : /missed|call/.test(t) ? 'missed' : 'quote';
        openTemplate(key);
      } })])]);
  }
  function findLeads(q) {
    var m = q.match(/(?:find|search|get|list)\s+(?:me\s+)?(?:some\s+)?(.+?)\s+(?:businesses|companies|shops|firms|contractors|leads)?\s*(?:in|near|around)\s+(.+?)[.?!]*$/i);
    var trade = m ? m[1].replace(/\b(businesses|companies|shops|firms|leads)\b/ig, '').trim() : '';
    var city = m ? m[2].trim() : '';
    if (!trade || !city) return say('bot', 'Tell me the trade and the place, for example "Find plumbing businesses in Kitchener".');
    $('#lTrade').value = trade; $('#lCity').value = city;
    if (!search()) return say('bot', 'You have used your 50 free leads. Upgrade to keep finding leads.');
    say('bot', 'I built a lead list for "' + trade + '" in ' + city + '. It is sample data in this demo, with the source shown for each contact.',
      [actions([el('button', { class: 'btn primary sm', type: 'button', text: 'Open the lead list', 'data-tab': 'leads' })])]);
  }
  function openTemplate(key) {
    var tp = C.TEMPLATES.filter(function (x) { return x.key === key; })[0];
    var a = C.fromTemplate(tp.key); C.state.autos.unshift(a); C.state.current = a.id; C.save(); C.renderStudio(); C.showTab('studio');
  }
  function answer(q) {
    if (C.account && !C.account.require('use the AI', function () { answer(q); })) return;
    say('me', q.length > 600 ? q.slice(0, 600) + '…' : q);
    var t = q.toLowerCase();
    setTimeout(function () {
      if (C.account && C.account.route(q, t)) return;
      if (/^\s*(please\s+)?(summari[sz]e|summary|tl;?dr)/.test(t) || (q.length > 220 && (q.match(/[.!?](\s|$)/g) || []).length >= 3 && !/\b(draft|write|automate|find)\b/.test(t.slice(0, 80)))) return summarise(q);
      if (/\b(draft|write|compose)\b/.test(t) || /\b(email|message|text)\s+(to|for)\b/.test(t)) return draft(q);
      if (/\b(find|search|list|get)\b.*\b(in|near|around)\b/.test(t) && !/repeat|my week/.test(t)) return findLeads(q);
      if (/repeat|my week|where.*time|analy[sz]e/.test(t)) {
        return say('bot', 'The analyzer reads a simple task log and ranks what repeats. Want to try it with the sample week?',
          [actions([el('button', { class: 'btn primary sm', type: 'button', text: 'Analyze the sample week', onclick: function () { C.showTab('analyze'); $('#loadSample').click(); } })])]);
      }
      var hit = ANSWERS.filter(function (a) { return a.re.test(t); })[0];
      if (hit) {
        var tp = C.TEMPLATES.filter(function (x) { return x.key === hit.tpl; })[0];
        return say('bot', hit.text, [actions([el('button', { class: 'btn primary sm', type: 'button', text: 'Open "' + tp.name + '" in the workstation', onclick: function () { openTemplate(tp.key); } })])]);
      }
      say('bot', 'I can draft a message, summarise text you paste, suggest an automation for a task, or build a lead list. Tell me a bit more about what you need. If it is unusual, Minds On Fire can look at it with you.',
        [actions([el('button', { class: 'btn ghost sm', type: 'button', 'data-tab': 'build', text: 'Ask Minds On Fire' })])]);
    }, 300);
  }
  C.chat = { say: say, actions: actions, copyBtn: copyBtn, draft: draft, summarise: summarise, findLeads: findLeads,
    runSearch: function () { return search(); }, lastLeads: function () { return lastLeads; } };
  function initChat() {
    $('#chatLog').hidden = true;
    var s = $('#chatSuggest');
    SUGGEST.forEach(function (pair) { var x = pair[1]; s.appendChild(el('button', { class: 'starter', type: 'button', text: pair[0], onclick: function () {
      if (/^Summarise text/.test(x)) { $('#chatIn').focus(); $('#chatIn').placeholder = 'Paste the text to summarise here, then press Run'; C.toast('Paste your text, then press Run'); return; }
      answer(x);
    } })); });
    $('#chatForm').addEventListener('submit', function (e) {
      e.preventDefault(); var v = $('#chatIn').value.trim(); if (!v) return; $('#chatIn').value = ''; answer(v);
    });
    $('#chatIn').addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('#chatForm').requestSubmit ? $('#chatForm').requestSubmit() : $('#chatForm').dispatchEvent(new Event('submit')); }
    });
    var mb = $('#menuBtn');
    mb.addEventListener('click', function () {
      var open = document.body.classList.toggle('menu-open'); mb.setAttribute('aria-expanded', String(open));
    });
    $('#scrim').addEventListener('click', function () { document.body.classList.remove('menu-open'); mb.setAttribute('aria-expanded', 'false'); });
  }

  renderStore();
  initChat();
  $('#lSearch').addEventListener('click', search);
  $('#lExport').addEventListener('click', exportCsv);
})();
