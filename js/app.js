/* Clickopotamus: offline workflow analyzer and automation playground.
   Everything stays in this browser (localStorage). Nothing is sent anywhere. */
(function () {
  'use strict';

  var STORE = 'clickopotamus.v1';
  var CONTACT = 'solutions@mindsonfire.ca';

  // ---------- helpers ----------
  function $(s, r) { return (r || document).querySelector(s); }
  function $all(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'text') n.textContent = attrs[k];
      else if (k === 'class') n.className = attrs[k];
      else if (k.indexOf('on') === 0) n.addEventListener(k.slice(2), attrs[k]);
      else n.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c != null) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }
  function uid() { return Math.random().toString(36).slice(2, 9); }
  function round1(n) { return Math.round(n * 10) / 10; }
  function toast(msg) {
    var t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }
  // Storage: on the Android app, window.AndroidDB saves to a local SQLite database; in a browser, localStorage.
  var NATIVE = typeof window.AndroidDB !== 'undefined';
  function load() {
    try {
      if (NATIVE) return JSON.parse(window.AndroidDB.loadState()) || {};
      return JSON.parse(localStorage.getItem(STORE)) || {};
    } catch (e) { return {}; }
  }
  var saveTimer = null;
  function flush() {
    clearTimeout(saveTimer); saveTimer = null;
    try {
      if (NATIVE) { if (!window.AndroidDB.saveState(JSON.stringify(state))) toast('Could not save on this device'); }
      else localStorage.setItem(STORE, JSON.stringify(state));
    } catch (e) { /* storage full or blocked */ }
  }
  function save() {
    if (!NATIVE) { flush(); return; }
    clearTimeout(saveTimer); saveTimer = setTimeout(flush, 250);   // batch rapid edits into one SQLite write
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden && saveTimer) flush(); });
  window.addEventListener('pagehide', function () { if (saveTimer) flush(); });

  var state = load();
  // saved data may be old, corrupt or edited by hand: keep only the shapes the app expects
  function obj(v) { return v && typeof v === 'object' && !Array.isArray(v) ? v : null; }
  if (!obj(state)) state = {};
  state.autos = Array.isArray(state.autos) ? state.autos.filter(function (a) { return obj(a) && Array.isArray(a.steps); }) : [];
  state.activity = typeof state.activity === 'string' ? state.activity : '';
  state.analysis = obj(state.analysis) && Array.isArray(state.analysis.top) ? state.analysis : null;
  state.contact = obj(state.contact) || {};
  ['name', 'biz', 'need'].forEach(function (k) { if (state.contact[k] != null && typeof state.contact[k] !== 'string') delete state.contact[k]; });

  // ---------- sample data ----------
  function sampleActivity() {
    var people = ['Sam', 'Priya', 'Dan'];
    var daily = [
      ['Gmail', 'Follow up on sent quote', 10, 3],
      ['Phone', 'Call back missed call', 6, 4],
      ['QuickBooks', 'Copy job details into invoice', 12, 2],
      ['Google Sheets', 'Update job tracker', 8, 2],
      ['Gmail', 'Reply to new website enquiry', 9, 2],
      ['Calendar', 'Confirm tomorrow\'s appointments by text', 15, 1]
    ];
    var weekly = [
      ['QuickBooks', 'Send overdue invoice reminder', 7, 4],
      ['Google Sheets', 'Build weekly jobs report', 45, 1],
      ['Gmail', 'Ask happy customer for a review', 5, 3],
      ['Dropbox', 'Rename and file job photos', 20, 1]
    ];
    var rare = [
      ['Gmail', 'Negotiate supplier pricing', 40],
      ['Phone', 'Handle customer complaint', 25],
      ['Paper', 'Plan next month\'s staffing', 60]
    ];
    var out = ['date, person, app, task, minutes'];
    var start = new Date(2026, 11, 1);
    var seq = 0;
    for (var d = 0; d < 14; d++) {
      var day = new Date(start.getTime() + d * 86400000);
      var dow = day.getDay();
      if (dow === 0 || dow === 6) continue;
      var iso = day.getFullYear() + '-' + String(day.getMonth() + 1).padStart(2, '0') + '-' + String(day.getDate()).padStart(2, '0');
      daily.forEach(function (t) {
        for (var i = 0; i < t[3]; i++) {
          seq++;
          var jitter = (seq * 7) % 5 - 2;
          out.push([iso, people[seq % 3], t[0], t[1], Math.max(2, t[2] + jitter)].join(', '));
        }
      });
      if (dow === 1 || dow === 4) weekly.forEach(function (t) {
        for (var i = 0; i < t[3]; i++) { seq++; out.push([iso, people[seq % 3], t[0], t[1], t[2]].join(', ')); }
      });
      if (d % 5 === 2) { var r = rare[(d / 5) | 0]; if (r) out.push([iso, 'Sam', r[0], r[1], r[2]].join(', ')); }
    }
    return out.join('\n');
  }

  // ---------- analysis engine ----------
  var RULE_WORDS = ['follow up', 'follow-up', 'reminder', 'remind', 'copy', 'paste', 'enter', 'update', 'send', 'confirm',
    'rename', 'file ', 'report', 'export', 'import', 'invoice', 'call back', 'reply', 'review', 'schedule', 'book', 'tracker'];
  var HUMAN_WORDS = ['negotiate', 'complaint', 'plan', 'interview', 'strategy', 'design', 'hire', 'decide'];

  function splitLine(line) {
    // simple CSV: supports quoted fields with commas
    var out = [], cur = '', q = false;
    for (var i = 0; i < line.length; i++) {
      var c = line[i];
      if (c === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
      else if ((c === ',' || c === '\t' || c === ';') && !q) { out.push(cur.trim()); cur = ''; }
      else cur += c;
    }
    out.push(cur.trim());
    return out;
  }

  function parse(text) {
    var rows = [], skipped = 0;
    text.split(/\r?\n/).forEach(function (raw, idx) {
      var line = raw.trim();
      if (!line) return;
      var f = splitLine(line);
      if (idx === 0 && /date/i.test(f[0]) && /task/i.test(line)) return; // header
      if (f.length < 5) { skipped++; return; }
      var date = new Date(f[0]);
      var mins = parseFloat(f[4]);
      if (isNaN(date.getTime()) || isNaN(mins) || mins < 0 || !f[3]) { skipped++; return; }
      rows.push({ date: date, day: f[0], person: f[1], app: f[2] || 'Other', task: f[3], minutes: Math.min(mins, 600) });
    });
    return { rows: rows, skipped: skipped };
  }

  function normalise(task) {
    return task.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').replace(/\b(the|a|an|for|to|on|of|my|our)\b/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function ruleScore(task) {
    var t = ' ' + task.toLowerCase() + ' ';
    var s = 0;
    RULE_WORDS.forEach(function (w) { if (t.indexOf(w) >= 0) s += 1; });
    HUMAN_WORDS.forEach(function (w) { if (t.indexOf(w) >= 0) s -= 2; });
    return Math.max(-2, Math.min(3, s));
  }

  function analyze(rows) {
    if (!rows.length) return null;
    var groups = {}, people = {}, minT = Infinity, maxT = -Infinity, totalMin = 0;
    rows.forEach(function (r) {
      var key = r.app.toLowerCase() + '|' + normalise(r.task);
      var g = groups[key] || (groups[key] = { task: r.task, app: r.app, count: 0, minutes: 0, days: {}, people: {} });
      g.count++; g.minutes += r.minutes; g.days[r.day] = 1; g.people[r.person || '?'] = 1;
      people[r.person || '?'] = 1;
      minT = Math.min(minT, r.date.getTime()); maxT = Math.max(maxT, r.date.getTime());
      totalMin += r.minutes;
    });
    var spanDays = Math.max(1, Math.round((maxT - minT) / 86400000) + 1);
    var weeks = Math.max(1, spanDays / 7);
    var list = Object.keys(groups).map(function (k) {
      var g = groups[k];
      var hrsWeek = g.minutes / 60 / weeks;
      var freq = g.count / weeks;
      var rs = ruleScore(g.task);
      // 0-100: frequency, weekly time and rule-likeness; one-off tasks score low
      var score = Math.min(40, freq * 4) + Math.min(40, hrsWeek * 16) + (rs + 2) * 4;
      if (g.count < 2) score *= 0.3;
      return {
        task: g.task, app: g.app, count: g.count, minutes: g.minutes, days: Object.keys(g.days).length,
        people: Object.keys(g.people).length, hrsWeek: hrsWeek, score: Math.round(Math.max(0, Math.min(100, score))),
        template: suggestTemplate(g.task)
      };
    }).sort(function (a, b) { return b.score - a.score || b.minutes - a.minutes; });
    return {
      entries: rows.length, spanDays: spanDays, weeks: weeks, people: Object.keys(people).length,
      totalHrsWeek: totalMin / 60 / weeks, patterns: list,
      repeatHrsWeek: list.filter(function (p) { return p.score >= 50; }).reduce(function (s, p) { return s + p.hrsWeek; }, 0)
    };
  }

  // ---------- automation blocks ----------
  var TRIGGERS = [
    { id: 'quote_sent', label: 'A quote is sent', sample: ['Quote #1042 sent to Lakeview Dental', 'Quote #1043 sent to J. Martin', 'Quote #1044 sent to Oak St Rentals'] },
    { id: 'invoice_overdue', label: 'An invoice becomes overdue', sample: ['Invoice #887 is 7 days overdue (Riverside Cafe)', 'Invoice #891 is 3 days overdue (K. Osei)'] },
    { id: 'missed_call', label: 'A call is missed', sample: ['Missed call from 519-555-0142 at 6:40 pm', 'Missed call from 519-555-0187 at 12:05 pm'] },
    { id: 'form', label: 'A website form is submitted', sample: ['New enquiry: "Furnace making a noise" from A. Chen', 'New enquiry: "Quote for bathroom reno" from M. Silva'] },
    { id: 'job_done', label: 'A job is marked complete', sample: ['Job #3310 complete (Patel residence)', 'Job #3312 complete (Northgate Plaza)'] },
    { id: 'schedule', label: 'Every weekday at 4 pm', sample: ['Monday 4:00 pm', 'Tuesday 4:00 pm'] },
    { id: 'email_attach', label: 'An email arrives with an attachment', sample: ['Email from supplier with "Invoice_5521.pdf"', 'Email from client with "site-photos.zip"'] }
  ];
  var STEPS = {
    email: { label: 'Send email', ph: 'Subject or short message', verb: 'Would send email' },
    sms: { label: 'Send text', ph: 'Text message', verb: 'Would send text' },
    wait: { label: 'Wait', ph: 'e.g. 2 days', verb: 'Waited' },
    condition: { label: 'Only if', ph: 'e.g. no reply yet', verb: 'Checked condition' },
    sheet: { label: 'Add row to sheet', ph: 'Which sheet', verb: 'Would add a row to' },
    crm: { label: 'Update customer record', ph: 'Field to update', verb: 'Would update customer record' },
    task: { label: 'Create task', ph: 'Task for the team', verb: 'Would create task' },
    notify: { label: 'Notify the team', ph: 'Who, and what to say', verb: 'Would notify the team' },
    file: { label: 'Save file to folder', ph: 'Folder name', verb: 'Would save the file to' },
    report: { label: 'Build summary report', ph: 'What to include', verb: 'Would build report' }
  };
  var TEMPLATES = [
    { key: 'quote', name: 'Quote follow-up', trigger: 'quote_sent', manual: 10, runs: 15, steps: [
      ['wait', '2 days'], ['condition', 'no reply yet'], ['email', 'Friendly check-in on your quote'], ['wait', '3 days'], ['condition', 'still no reply'], ['task', 'Call the customer']] },
    { key: 'overdue', name: 'Overdue invoice reminder', trigger: 'invoice_overdue', manual: 7, runs: 8, steps: [
      ['email', 'Polite reminder with payment link'], ['wait', '5 days'], ['condition', 'still unpaid'], ['notify', 'Office manager: follow up by phone']] },
    { key: 'missed', name: 'Missed-call text-back', trigger: 'missed_call', manual: 6, runs: 20, steps: [
      ['sms', 'Sorry we missed you. Reply with what you need or book a time here.'], ['crm', 'Log the call'], ['task', 'Call back within 1 hour']] },
    { key: 'intake', name: 'New enquiry intake', trigger: 'form', manual: 9, runs: 10, steps: [
      ['email', 'Thanks, here is what happens next'], ['sheet', 'Leads tracker'], ['notify', 'Sales: new enquiry']] },
    { key: 'review', name: 'Review request after a job', trigger: 'job_done', manual: 5, runs: 6, steps: [
      ['wait', '1 day'], ['email', 'How did we do? Leave a quick review'], ['crm', 'Mark review requested']] },
    { key: 'report', name: 'Daily jobs summary', trigger: 'schedule', manual: 20, runs: 5, steps: [
      ['report', 'Jobs done, quotes out, invoices due'], ['email', 'Send summary to the owner']] },
    { key: 'invoice', name: 'Job details into invoice', trigger: 'job_done', manual: 12, runs: 10, steps: [
      ['crm', 'Pull job details'], ['report', 'Draft invoice from job details'], ['task', 'Office checks and sends invoice']] },
    { key: 'files', name: 'File incoming attachments', trigger: 'email_attach', manual: 4, runs: 15, steps: [
      ['file', 'Supplier invoices'], ['sheet', 'Bills to pay']] }
  ];
  function suggestTemplate(task) {
    var t = task.toLowerCase();
    if (/quote/.test(t)) return 'quote';
    if (/overdue|reminder|unpaid|payment/.test(t)) return 'overdue';
    if (/missed|call back/.test(t)) return 'missed';
    if (/enquir|inquir|lead|website|form/.test(t)) return 'intake';
    if (/review|testimonial/.test(t)) return 'review';
    if (/report|summary/.test(t)) return 'report';
    if (/invoice/.test(t)) return 'invoice';
    if (/photo|file|rename|attachment/.test(t)) return 'files';
    if (/confirm|appointment|remind/.test(t)) return 'missed';
    return 'intake';
  }
  function fromTemplate(key, extra) {
    var tp = TEMPLATES.filter(function (x) { return x.key === key; })[0] || TEMPLATES[0];
    var a = { id: uid(), name: tp.name, trigger: tp.trigger, manual: tp.manual, runs: tp.runs,
      steps: tp.steps.map(function (s) { return { id: uid(), type: s[0], value: s[1] }; }) };
    if (extra) Object.keys(extra).forEach(function (k) { a[k] = extra[k]; });
    return a;
  }

  // ---------- tabs (plain #names that differ from element ids, so the page never jumps) ----------
  var HASH = { scan: 'check', home: 'ask', finder: 'find-customers', leads: 'find-leads', studio: 'automations', analyze: 'my-week', store: 'apps', build: 'talk-to-us' };
  function tabFromHash() {
    var h = (location.hash || '').replace(/^#\/?/, '');
    for (var k in HASH) if (HASH[k] === h || k === h) return k;
    return 'scan';
  }
  // in-page confirm (browser confirm() is blocked in some frames)
  function ask(text, yes, then) {
    $('#askText').textContent = text; $('#askYes').textContent = yes || 'OK';
    var box = $('#askBox'); box.hidden = false; $('#askYes').focus();
    function done(ok) { box.hidden = true; $('#askYes').onclick = $('#askNo').onclick = null; if (ok) then(); }
    $('#askYes').onclick = function () { done(true); }; $('#askNo').onclick = function () { done(false); };
  }
  // show text to copy when a download is not possible
  function offerCopy(title, text) {
    $('#copyTitle').textContent = title; $('#copyText').value = text; $('#copyBox').hidden = false;
  }
  $('#copyClose').addEventListener('click', function () { $('#copyBox').hidden = true; });
  $('#copyGo').addEventListener('click', function () {
    var t = $('#copyText'); t.select();
    var ok = function () { toast('Copied'); }, bad = function () { try { document.execCommand('copy'); toast('Copied'); } catch (e) { toast('Select the text and copy it'); } };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t.value).then(ok, bad); else bad();
  });
  // Escape closes the top pop-up; only one pop-up is ever open
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var open = $all('.modal').filter(function (m) { return !m.hidden; }).pop();
    if (open) { var c = open.querySelector('#askNo, #copyClose, #pwClose, #gLater'); if (c) c.click(); else open.hidden = true; }
    else document.body.classList.remove('menu-open');
  });
  var FRAMED = (function () { try { return window.self !== window.top; } catch (e) { return true; } })();

  function showTab(name) {
    $all('.panel').forEach(function (p) { p.hidden = p.id !== name; });
    $all('.nav button').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.tab === name)); });
    document.body.classList.remove('menu-open');
    var mb = $('#menuBtn'); if (mb) mb.setAttribute('aria-expanded', 'false');
    if (name === 'build') renderSummary();
    try { if (history.replaceState) history.replaceState(null, '', '#' + (HASH[name] || name)); } catch (e) {}
    window.scrollTo(0, 0);
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-tab]');
    if (t) { e.preventDefault(); showTab(t.dataset.tab); }
  });

  // ---------- analyze UI ----------
  function runAnalysis(text, quiet) {
    var p = parse(text);
    var a = analyze(p.rows);
    $('#parseNote').textContent = p.rows.length ? (p.rows.length + ' tasks read' + (p.skipped ? ', ' + p.skipped + ' lines skipped (need 5 fields and a date)' : '') + '.') : 'No valid lines found. Use: date, person, app, task, minutes';
    if (!a) { $('#results').hidden = true; state.analysis = null; save(); return; }
    state.activity = text;
    state.analysis = { entries: a.entries, spanDays: a.spanDays, people: a.people, totalHrsWeek: a.totalHrsWeek, repeatHrsWeek: a.repeatHrsWeek, top: a.patterns.slice(0, 5) };
    save();
    renderResults(a);
    if (!quiet) $('#results').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function renderResults(a) {
    var s = $('#stats'); s.innerHTML = '';
    [[round1(a.repeatHrsWeek) + ' h', 'a week you could automate'], [round1(a.totalHrsWeek) + ' h', 'a week logged'], [a.entries, 'tasks over ' + a.spanDays + ' days']]
      .forEach(function (x) { s.appendChild(el('div', { class: 'stat' }, [el('b', { text: String(x[0]) }), el('span', { text: x[1] })])); });
    var tb = $('#patterns tbody'); tb.innerHTML = '';
    a.patterns.slice(0, 15).forEach(function (p) {
      var bar = el('div', { class: 'bar' }, [el('i', { style: 'width:' + Math.max(4, p.score) + 'px' }), el('em', { text: String(p.score) })]);
      var btn = p.score >= 30 ? el('button', { class: 'btn ghost sm', text: 'Automate', onclick: function () {
        var auto = fromTemplate(p.template, { name: p.task, manual: Math.round(p.minutes / p.count), runs: Math.max(1, Math.round(p.count / a.weeks)) });
        state.autos.unshift(auto); state.current = auto.id; save(); renderStudio(); showTab('studio'); toast('Started from "' + p.task + '"');
      } }) : el('span', { class: 'hint', text: 'Keep by hand' });
      tb.appendChild(el('tr', null, [
        el('td', { text: p.task }), el('td', { text: p.app }), el('td', { class: 'num', text: String(p.count) }),
        el('td', { class: 'num', text: round1(p.hrsWeek).toFixed(1) }), el('td', null, [bar]), el('td', null, [btn])
      ]));
    });
    $('#results').hidden = false;
  }

  $('#loadSample').addEventListener('click', function () { $('#activity').value = sampleActivity(); runAnalysis($('#activity').value); });
  $('#analyzeBtn').addEventListener('click', function () { runAnalysis($('#activity').value); });
  $('#csvFile').addEventListener('change', function (e) {
    var f = e.target.files[0]; if (!f) return;
    if (f.size > 2 * 1024 * 1024) { toast('That file is over 2 MB. Try a smaller export.'); return; }
    var r = new FileReader();
    r.onload = function () { $('#activity').value = String(r.result); runAnalysis($('#activity').value); };
    r.readAsText(f); e.target.value = '';
  });

  // ---------- workstation UI ----------
  function current() {
    return state.autos.filter(function (a) { return a.id === state.current; })[0];
  }
  function renderStudio() {
    var list = $('#autoList'); list.innerHTML = '';
    if (!state.autos.length) list.appendChild(el('li', { class: 'empty', text: 'Nothing saved yet.' }));
    state.autos.forEach(function (a) {
      var mins = a.manual * a.runs;
      list.appendChild(el('li', null, [el('button', { type: 'button', class: a.id === state.current ? 'active' : '', 'aria-pressed': String(a.id === state.current),
        onclick: function () { state.current = a.id; save(); renderStudio(); } },
        [el('span', { text: a.name || 'Untitled' }), el('small', { text: round1(mins / 60) + ' h/wk' })])]));
    });
    var tl = $('#templateList'); tl.innerHTML = '';
    TEMPLATES.forEach(function (t) {
      tl.appendChild(el('li', null, [el('button', { type: 'button', onclick: function () {
        var a = fromTemplate(t.key); state.autos.unshift(a); state.current = a.id; save(); renderStudio(); toast('Template added: ' + t.name);
      } }, [el('span', { text: t.name }), el('small', { text: 'Use' })])]));
    });
    var trig = $('#trigger');
    if (!trig.options.length) TRIGGERS.forEach(function (t) { trig.appendChild(el('option', { value: t.id, text: t.label })); });
    var pal = $('#palette');
    if (!pal.children.length) Object.keys(STEPS).forEach(function (k) {
      pal.appendChild(el('button', { class: 'chip', type: 'button', text: '+ ' + STEPS[k].label, onclick: function () {
        var a = ensureCurrent(); a.steps.push({ id: uid(), type: k, value: '' }); save(); renderEditor(); renderStudio();
      } }));
    });
    renderEditor();
  }
  function ensureCurrent() {
    var a = current();
    if (!a) { a = { id: uid(), name: 'My automation', trigger: TRIGGERS[0].id, manual: 10, runs: 10, steps: [] }; state.autos.unshift(a); state.current = a.id; }
    return a;
  }
  function renderEditor() {
    var a = current();
    var disabled = !a;
    ['#autoName', '#trigger', '#manualMin', '#runsWeek', '#saveAuto', '#testAuto', '#deleteAuto'].forEach(function (s) { $(s).disabled = disabled; });
    $('#testOut').hidden = true;
    var ol = $('#steps'); ol.innerHTML = '';
    if (!a) { $('#autoName').value = ''; ol.appendChild(el('li', { class: 'hint', text: 'Pick a starting point to begin.' })); return; }
    $('#autoName').value = a.name;
    $('#trigger').value = a.trigger;
    $('#manualMin').value = a.manual;
    $('#runsWeek').value = a.runs;
    if (!a.steps.length) ol.appendChild(el('li', { class: 'hint', text: 'No steps yet. Add one from the blocks below.' }));
    a.steps.forEach(function (s, i) {
      var def = STEPS[s.type] || STEPS.task;
      var input = el('input', { type: 'text', maxlength: '160', placeholder: def.ph, value: s.value || '' });
      input.addEventListener('input', function () { s.value = input.value; save(); });
      ol.appendChild(el('li', null, [
        el('div', { class: 'step-head' }, [
          el('b', { text: (i + 1) + '. ' + def.label }),
          el('div', { class: 'step-tools' }, [
            el('button', { class: 'icon', type: 'button', title: 'Move up', 'aria-label': 'Move step up', text: '\u2191', onclick: function () { move(i, -1); } }),
            el('button', { class: 'icon', type: 'button', title: 'Move down', 'aria-label': 'Move step down', text: '\u2193', onclick: function () { move(i, 1); } }),
            el('button', { class: 'icon', type: 'button', title: 'Remove', 'aria-label': 'Remove step', text: '\u2715', onclick: function () { a.steps.splice(i, 1); save(); renderEditor(); } })
          ])
        ]), input
      ]));
    });
    function move(i, d) {
      var j = i + d; if (j < 0 || j >= a.steps.length) return;
      var t = a.steps[i]; a.steps[i] = a.steps[j]; a.steps[j] = t; save(); renderEditor();
    }
  }
  function readEditor() {
    var a = current(); if (!a) return null;
    a.name = $('#autoName').value.trim() || 'Untitled';
    a.trigger = $('#trigger').value;
    a.manual = Math.max(0, Math.min(600, parseFloat($('#manualMin').value) || 0));
    a.runs = Math.max(0, Math.min(2000, parseFloat($('#runsWeek').value) || 0));
    save(); return a;
  }
  ['#autoName', '#trigger', '#manualMin', '#runsWeek'].forEach(function (s) {
    $(s).addEventListener('change', function () { readEditor(); renderStudio(); });
  });
  $('#newAuto').addEventListener('click', function () {
    var a = { id: uid(), name: 'My automation', trigger: TRIGGERS[0].id, manual: 10, runs: 10, steps: [] };
    state.autos.unshift(a); state.current = a.id; save(); renderStudio(); $('#autoName').focus();
  });
  $('#saveAuto').addEventListener('click', function () { readEditor(); renderStudio(); toast('Saved in this browser'); });
  $('#deleteAuto').addEventListener('click', function () {
    var a = current(); if (!a) return;
    ask('Delete "' + a.name + '"?', 'Delete', function () {
      state.autos = state.autos.filter(function (x) { return x.id !== a.id; });
      state.current = state.autos[0] && state.autos[0].id; save(); renderStudio();
    });
  });
  $('#testAuto').addEventListener('click', function () {
    var a = readEditor(); if (!a) return;
    renderStudio();
    var trig = TRIGGERS.filter(function (t) { return t.id === a.trigger; })[0] || TRIGGERS[0];
    var log = $('#testLog'); log.innerHTML = '';
    var clock = 9 * 60;
    function line(text) {
      var hh = Math.floor(clock / 60) % 24, mm = clock % 60;
      log.appendChild(el('li', null, [el('span', { class: 't', text: String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0') }), text]));
    }
    if (!a.steps.length) line('Add at least one step to test this automation.');
    trig.sample.forEach(function (ev, n) {
      clock += 7 + n * 11;
      line('Start: ' + ev);
      var stop = false;
      a.steps.forEach(function (s, i) {
        if (stop) return;
        var def = STEPS[s.type] || STEPS.task;
        var v = (s.value || '').trim();
        if (s.type === 'wait') { line('Wait ' + (v || 'a while') + ', then continue'); return; }
        if (s.type === 'condition') {
          // alternate outcomes so people see both paths
          var pass = n === 0 || (n + i) % 2 === 0;
          line('Check "' + (v || 'condition') + '": ' + (pass ? 'yes, continue' : 'no, stop here'));
          if (!pass) stop = true;
          return;
        }
        clock += 1;
        line(def.verb + (v ? (/to$/.test(def.verb) ? ' ' : ': ') + v : ''));
      });
    });
    var hrs = a.manual * a.runs / 60;
    $('#saving').innerHTML = '';
    $('#saving').appendChild(el('div', null, [
      'Time saved: about ', el('b', { text: round1(hrs) + ' hours a week' }),
      ' (' + a.runs + ' times × ' + a.manual + ' min).'
    ]));
    $('#testOut').hidden = false;
    $('#testOut').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });

  // ---------- get it built ----------
  function summaryText() {
    var lines = [];
    var an = state.analysis;
    if (an) {
      lines.push('Workflow analysis: ' + an.entries + ' tasks over ' + an.spanDays + ' days, about ' + round1(an.totalHrsWeek) + ' h logged per week, ' + round1(an.repeatHrsWeek) + ' h/week worth automating.');
      lines.push('Top repeated tasks:');
      an.top.forEach(function (p) { lines.push('- ' + p.task + ' (' + p.app + '): ' + p.count + ' times, ' + round1(p.hrsWeek) + ' h/week'); });
    }
    if (state.autos.length) {
      lines.push('Automations I tried in the workstation:');
      state.autos.slice(0, 6).forEach(function (a) {
        var trig = TRIGGERS.filter(function (t) { return t.id === a.trigger; })[0];
        lines.push('- ' + a.name + ': when ' + (trig ? trig.label.toLowerCase() : a.trigger) + ', ' +
          (a.steps.map(function (s) { return (STEPS[s.type] || STEPS.task).label.toLowerCase() + (s.value ? ' (' + s.value + ')' : ''); }).join(', then ') || 'no steps yet') +
          '. About ' + round1(a.manual * a.runs / 60) + ' h/week manual.');
      });
    }
    return lines.join('\n');
  }
  function renderSummary() {
    var box = $('#summary'); box.innerHTML = '';
    var an = state.analysis;
    if (!an && !state.autos.length) { box.hidden = true; $('#cIncl').closest('label').hidden = true; return; }
    box.hidden = false; $('#cIncl').closest('label').hidden = false;
    if (an) {
      box.appendChild(el('p', null, [el('strong', { text: round1(an.repeatHrsWeek) + ' h a week' }), ' of repeated work found in ' + an.entries + ' logged tasks.']));
      box.appendChild(el('ul', null, an.top.slice(0, 3).map(function (p) { return el('li', { text: p.task + ' · ' + round1(p.hrsWeek) + ' h/week' }); })));
    }
    if (state.autos.length) {
      box.appendChild(el('p', null, [el('strong', { text: state.autos.length + ' automation' + (state.autos.length > 1 ? 's' : '') }), ' tried in the workstation:']));
      box.appendChild(el('ul', null, state.autos.slice(0, 4).map(function (a) { return el('li', { text: a.name }); })));
    }
  }
  function requestText() {
    var c = state.contact;
    var parts = ['Hi Minds On Fire,', '', 'I tried Clickopotamus and would like to talk about the real version.', ''];
    if (c.name) parts.push('Name: ' + c.name);
    if (c.biz) parts.push('Business: ' + c.biz);
    if (c.need) parts.push('', 'What I would like automated or built:', c.need);
    if ($('#cIncl').checked) { var s = summaryText(); if (s) parts.push('', s); }
    parts.push('', 'Thanks');
    return parts.join('\n');
  }
  ['cName', 'cBiz', 'cNeed'].forEach(function (id) {
    var key = id.slice(1).toLowerCase();
    $('#' + id).value = state.contact[key] || '';
    $('#' + id).addEventListener('input', function () { state.contact[key] = $('#' + id).value; save(); });
  });
  function needAccount(reason, then) {
    var acc = window.Clickopotamus && window.Clickopotamus.account;
    return !acc || acc.require(reason, then);
  }
  $('#sendMail').addEventListener('click', function sendReq() {
    if (!needAccount('send your request', sendReq)) return;
    var subj = 'Clickopotamus request' + (state.contact.biz ? ': ' + state.contact.biz : '');
    var body = requestText();
    if (body.length > 1800) body = body.slice(0, 1800) + '\n…';
    window.location.href = 'mailto:' + CONTACT + '?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(body);
  });
  $('#copyReq').addEventListener('click', function copyReq() {
    if (!needAccount('copy your request', copyReq)) return;
    var t = requestText();
    if (NATIVE) { toast(window.AndroidDB.copyText(t) ? 'Request copied' : 'Copy failed'); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { toast('Request copied'); }, function () { toast('Copy failed. Select and copy by hand.'); });
    else toast('Copy is not available in this browser.');
  });

  $('#resetAll').addEventListener('click', function () {
    var skip = this.dataset.skipConfirm === '1'; delete this.dataset.skipConfirm;
    function wipe() {
      clearTimeout(saveTimer); saveTimer = null;
      if (NATIVE) window.AndroidDB.clearAll(); else { try { localStorage.removeItem(STORE); } catch (e) {} }
      location.hash = ''; location.reload();
    }
    if (skip) wipe(); else ask('Clear your account, activity, automations and leads count from this device?', 'Clear', wipe);
  });

  // ---------- start ----------
  if (state.activity) { $('#activity').value = state.activity; runAnalysis(state.activity, true); }
  renderStudio();
  showTab(tabFromHash());
  window.addEventListener('hashchange', function () { var t = tabFromHash(); if ($('#' + t).hidden) showTab(t); });

  // test hook
  window.Clickopotamus = { parse: parse, analyze: analyze, sampleActivity: sampleActivity, suggestTemplate: suggestTemplate, TEMPLATES: TEMPLATES,
    showTab: showTab, toast: toast, el: el, state: state, save: save, fromTemplate: fromTemplate, renderStudio: renderStudio,
    native: NATIVE, flush: flush, ask: ask, offerCopy: offerCopy, framed: FRAMED,
    back: function () {   // Android back button: return to Home before leaving the app
      if (document.body.classList.contains('menu-open')) { document.body.classList.remove('menu-open'); return true; }
      var open = $all('.panel').filter(function (p) { return !p.hidden; })[0];
      if (open && open.id !== 'scan') { showTab('scan'); return true; }
      return false;
    } };
})();
