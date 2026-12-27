/* Clickopotamus "Check my website": the front door.
   One box, one button. Then a few quick questions (one at a time, with a progress bar) while Google's free
   PageSpeed check runs in the background. Results show "open doors" (places customers slip away), each with
   a "Fix it" plan, "Draft it with AI" and "Do it for me" (Talk to us).
   Only the website address is sent, and only to Google PageSpeed Insights. Answers stay on this device.
   Also: Read aloud (speech synthesis) and voice typing (where the browser supports it). */
(function () {
  'use strict';
  var C = window.Clickopotamus; if (!C) return;
  var el = C.el, state = C.state;
  function $(s, r) { return (r || document).querySelector(s); }

  var TRADES = ['Plumbing', 'HVAC', 'Roofing', 'Electrical', 'Landscaping', 'Cleaning', 'Painting', 'Other'];
  var QUESTIONS = [
    { id: 'phone', q: 'On a phone, can people see your phone number without scrolling?',
      title: 'Your phone number is hard to find on a phone', impact: 3,
      why: 'Most people looking for a trade are on a phone and want to call now.',
      steps: ['Put a "Call now" button at the top of every page that dials when tapped.', 'Use the same number everywhere: website, Google and Facebook.', 'Test it: open your site on your phone and tap the number.'],
      ai: 'Write a short, friendly "Call now" line for the top of my website.' },
    { id: 'quote', q: 'Can someone ask you for a quote in 3 taps or less?',
      title: 'Asking for a quote takes too long', impact: 3,
      why: 'Every extra step loses people. Long forms feel like work.',
      steps: ['Use a short form with three boxes: name, phone, what needs doing.', 'Put a "Get a free quote" button on every page.', 'Send an automatic text back: "Thanks, we will call you today."'],
      ai: 'Write an automatic text reply for someone who just asked for a quote.' },
    { id: 'area', q: 'Does your homepage say which towns you serve?',
      title: 'Google cannot tell where you work', impact: 2,
      why: 'People search "near me" or a town name. If your site never says it, you rarely show up.',
      steps: ['Add "Serving [your town] and nearby" near the top of your homepage.', 'Make one page for each main service, naming the towns you cover.', 'Use the same area on your Google profile.'],
      ai: 'Write a homepage line that says which towns my business serves.' },
    { id: 'google', q: 'Do you have a Google Business Profile with photos?',
      title: 'You may be missing from Google Maps', impact: 3,
      why: 'The map results are the first thing people see when they search for a trade.',
      steps: ['Claim or check your free profile at business.google.com.', 'Add 10 real photos of your jobs, your hours and your services.', 'Post one update a month: a finished job, a tip or an offer.'],
      ai: 'Write a short Google Business Profile post about a job we just finished.' },
    { id: 'reviews', q: 'Have you had a new Google review in the last 3 months?',
      title: 'Your reviews look old', impact: 2,
      why: 'People trust recent reviews. Old ones make a business look quiet.',
      steps: ['Ask every happy customer the same day, with a direct link to leave a review.', 'Reply to every review, good or bad, kindly and briefly.', 'Show three recent reviews on your homepage.'],
      ai: 'Write a friendly text asking a happy customer for a Google review.' },
    { id: 'reply', q: 'Do you answer missed calls and web messages within an hour?',
      title: 'Slow replies lose jobs', impact: 3,
      why: 'Many people call the next business on the list if nobody answers quickly.',
      steps: ['Turn on an automatic text-back for missed calls.', 'Choose one person each day who owns the inbox.', 'Save ready-made answers for your most common questions.'],
      ai: 'Write an automatic text to send when I miss a customer call.' }
  ];
  // Google PageSpeed audits we explain in plain words
  var PSI_MAP = {
    'viewport': { title: 'Your site is not set up for phones', impact: 3, why: 'Text and buttons may be tiny on a phone.', steps: ['Ask your web person to add a mobile viewport tag.', 'Check every page on your own phone.', 'Make buttons at least a thumb wide.'] },
    'is-on-https': { title: 'Your site is not secure (no padlock)', impact: 3, why: 'Browsers warn visitors, and many leave.', steps: ['Turn on free HTTPS (SSL) with your web host.', 'Send all http:// visits to https://.', 'Check the padlock shows on every page.'] },
    'meta-description': { title: 'Google shows no summary of your site', impact: 2, why: 'Without one, Google picks random text for your search result.', steps: ['Write one sentence: what you do, where, and why choose you.', 'Add it as the page description (your website builder has a box for it).', 'Do the same for each main page.'] },
    'document-title': { title: 'Your page has no clear title', impact: 2, why: 'The title is the blue link people click in Google.', steps: ['Use: Service + Town + Business name.', 'Keep it under 60 characters.', 'Give each page its own title.'] },
    'image-alt': { title: 'Your photos have no descriptions', impact: 1, why: 'Google cannot see pictures; descriptions help it understand your work.', steps: ['Describe each photo in a few words, e.g. "New furnace installed in London, ON".', 'Add the description in your website builder.', 'Start with your homepage photos.'] },
    'font-size': { title: 'Text is too small on phones', impact: 2, why: 'Small text is hard to read and people leave.', steps: ['Use body text of at least 16 pixels.', 'Check headings and buttons on a phone.', 'Avoid light grey text on white.'] },
    'link-text': { title: 'Links just say "click here"', impact: 1, why: 'Clear links help visitors and Google know where they go.', steps: ['Name links by what they open, e.g. "See furnace repair".', 'Fix the links on your homepage first.', 'Keep link words short.'] }
  };

  var S = state.scan && typeof state.scan === 'object' ? state.scan : null;
  var step = 0, psiPending = null;

  // ---------- helpers ----------
  function cleanUrl(v) {
    v = (v || '').trim(); if (!v) return '';
    if (!/^https?:\/\//i.test(v)) v = 'https://' + v;
    try { var u = new URL(v); if (!/\./.test(u.hostname) || /\s/.test(v)) return ''; return u.origin + (u.pathname === '/' ? '' : u.pathname); } catch (e) { return ''; }
  }
  function host(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return u; } }
  function saveScan() { state.scan = S; C.save(); }
  function totalSteps() { return 2 + QUESTIONS.length; }

  // ---------- Google PageSpeed (free; can be busy) ----------
  function runPsi(url) {
    var api = 'https://www.googleapis.com/pagespeedonline/v5/runPagespeed?strategy=mobile&category=performance&category=seo&category=accessibility&category=best-practices&url=' + encodeURIComponent(url);
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 60000);
    S.psi = { status: 'running' }; saveScan();
    psiPending = fetch(api, ctl ? { signal: ctl.signal } : {}).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, code: r.status, j: j }; }); })
      .then(function (res) {
        clearTimeout(timer);
        if (!res.ok || !res.j.lighthouseResult) { S.psi = { status: res.code === 429 ? 'busy' : 'failed' }; return; }
        var lh = res.j.lighthouseResult, cats = lh.categories || {}, au = lh.audits || {};
        var fails = Object.keys(PSI_MAP).filter(function (k) { return au[k] && au[k].score !== null && au[k].score < 0.9; });
        var lcp = au['largest-contentful-paint'] ? au['largest-contentful-paint'].numericValue : null;
        S.psi = { status: 'done', speed: cats.performance ? Math.round(cats.performance.score * 100) : null,
          seo: cats.seo ? Math.round(cats.seo.score * 100) : null, lcp: lcp ? Math.round(lcp / 100) / 10 : null, fails: fails };
      })
      .catch(function () { clearTimeout(timer); S.psi = { status: 'failed' }; })
      .then(function () { psiPending = null; saveScan(); if (!$('#scanResult').hidden) renderResult(); });
  }

  // ---------- flow ----------
  function startScan() {
    var url = cleanUrl($('#scanUrl').value);
    if (!url) { $('#scanErr').textContent = 'Type your website, for example yourbusiness.com'; $('#scanUrl').focus(); return; }
    $('#scanErr').textContent = '';
    S = { url: url, trade: '', area: '', answers: {}, psi: null, at: Date.now() };
    saveScan(); runPsi(url);
    step = 0; show('q'); renderQuestion();
  }
  function show(which) {
    $('#scanStart').hidden = which !== 'start';
    $('#scanQ').hidden = which !== 'q';
    $('#scanResult').hidden = which !== 'result';
    window.scrollTo(0, 0);
  }
  function next() { step++; if (step >= totalSteps()) { S.done = true; saveScan(); show('result'); renderResult(true); } else renderQuestion(); }
  function back() { if (step === 0) { show('start'); return; } step--; renderQuestion(); }

  function renderQuestion() {
    var box = $('#scanQBody'); box.innerHTML = '';
    var n = step + 1, tot = totalSteps();
    // progress starts partly filled (the website is already in)
    $('#scanBar').style.width = Math.round(((n) / (tot + 1)) * 100) + '%';
    $('#scanStep').textContent = 'Step ' + n + ' of ' + tot + ' · checking ' + host(S.url);
    if (step === 0) {
      box.appendChild(el('h2', { class: 'q', text: 'What kind of work do you do?' }));
      var chips = el('div', { class: 'choices' });
      TRADES.forEach(function (t) {
        chips.appendChild(el('button', { type: 'button', class: 'choice' + (S.trade === t ? ' on' : ''), text: t, onclick: function () {
          if (t === 'Other') { var o = $('#scanOther'); o.hidden = false; o.focus(); return; }
          S.trade = t; saveScan(); next(); } }));
      });
      box.appendChild(chips);
      var other = el('input', { id: 'scanOther', type: 'text', maxlength: '60', placeholder: 'Type your trade', hidden: '' });
      other.addEventListener('keydown', function (e) { if (e.key === 'Enter' && other.value.trim()) { S.trade = other.value.trim(); saveScan(); next(); } });
      box.appendChild(other);
    } else if (step === 1) {
      box.appendChild(el('h2', { class: 'q', text: 'Where do you work?' }));
      var inp = el('input', { id: 'scanArea', type: 'text', maxlength: '80', placeholder: 'e.g. London, ON', value: S.area || '' });
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); go(); } });
      function go() { S.area = inp.value.trim(); saveScan(); next(); }
      box.appendChild(inp);
      box.appendChild(el('button', { type: 'button', class: 'btn primary block big', text: 'Continue', onclick: go }));
      setTimeout(function () { inp.focus(); }, 50);
    } else {
      var q = QUESTIONS[step - 2];
      box.appendChild(el('h2', { class: 'q', text: q.q }));
      var ch = el('div', { class: 'choices three' });
      [['yes', 'Yes'], ['no', 'No'], ['unsure', 'Not sure']].forEach(function (a) {
        ch.appendChild(el('button', { type: 'button', class: 'choice' + (S.answers[q.id] === a[0] ? ' on' : ''), text: a[1], onclick: function () { S.answers[q.id] = a[0]; saveScan(); next(); } }));
      });
      box.appendChild(ch);
    }
  }

  function findings() {
    var list = [];
    QUESTIONS.forEach(function (q) {
      var a = S.answers[q.id];
      if (a === 'no' || a === 'unsure') list.push({ key: q.id, title: q.title, why: q.why, steps: q.steps, ai: q.ai, impact: q.impact + (a === 'no' ? 0.5 : 0), check: a === 'unsure', src: 'you' });
    });
    if (S.psi && S.psi.status === 'done') {
      if (S.psi.speed !== null && S.psi.speed < 50) list.push({ key: 'speed', title: 'Your site is slow on phones', why: 'Google measured about ' + (S.psi.lcp || '?') + ' seconds before the main part shows. People leave after about 3.', steps: ['Shrink big photos before uploading (under 300 KB each).', 'Remove sliders, pop-ups and plugins you do not need.', 'Ask your host about caching, or a faster plan.'], ai: 'Write a short note to my web person asking them to make my site faster on phones.', impact: 3.2, src: 'google' });
      (S.psi.fails || []).forEach(function (k) { var m = PSI_MAP[k]; if (m) list.push({ key: k, title: m.title, why: m.why, steps: m.steps, ai: 'Explain simply how to fix this on my website: ' + m.title + '.', impact: m.impact, src: 'google' }); });
    }
    return list.sort(function (a, b) { return b.impact - a.impact; });
  }

  function renderResult(reveal) {
    var f = findings(), box = $('#scanOut'); box.innerHTML = '';
    var big = el('div', { class: 'peak' + (reveal ? ' reveal' : '') }, [
      el('img', { src: 'assets/logo.png?v=3', alt: '', width: '84', height: '84', class: 'peak-hippo' }),
      el('div', { class: 'peak-num', text: String(f.length) }),
      el('div', { class: 'peak-label', text: f.length === 1 ? 'open door found' : 'open doors found' }),
      el('p', { class: 'sub', text: f.length ? 'Places where customers may slip away from ' + host(S.url) + '. Start with the top one.' : 'No open doors found for ' + host(S.url) + '. Nice work.' })
    ]);
    box.appendChild(big);
    if (S.sample) box.appendChild(el('p', { class: 'sample-tag', text: 'Sample result for a made-up plumbing company' }));
    // Google status line
    var g = S.psi || {}, gline;
    if (g.status === 'running') gline = 'Google speed check is still running. Results will appear here.';
    else if (g.status === 'done') gline = 'Google speed check: ' + (g.speed !== null ? g.speed + ' out of 100 on phones' : 'done') + (g.seo !== null ? ' · search basics ' + g.seo + ' out of 100' : '') + '.';
    else if (g.status === 'busy') gline = 'Google speed check is busy right now. Tap "Check again" later.';
    else gline = 'Google could not check this site (it may be offline or blocking checks).';
    box.appendChild(el('p', { class: 'gline', text: gline }));

    f.forEach(function (x, i) {
      var plan = el('div', { class: 'fix-plan', hidden: '' }, [
        el('ol', null, x.steps.map(function (s) { return el('li', { text: s }); })),
        el('div', { class: 'row wrap-row' }, [
          el('button', { type: 'button', class: 'btn ghost sm', text: 'Draft it with AI', onclick: function () { draftWithAi(x); } }),
          el('button', { type: 'button', class: 'btn ghost sm', text: 'Do it for me', onclick: function () { doItForMe(x); } })
        ])
      ]);
      var fixBtn = el('button', { type: 'button', class: i === 0 ? 'btn primary sm' : 'btn ghost sm', text: 'Fix it', 'aria-expanded': 'false', onclick: function () {
        var open = plan.hidden; plan.hidden = !open; fixBtn.setAttribute('aria-expanded', String(open)); fixBtn.textContent = open ? 'Hide' : 'Fix it'; } });
      box.appendChild(el('div', { class: 'finding card' }, [
        el('div', { class: 'row between f-head' }, [
          el('div', null, [el('span', { class: 'f-num', text: String(i + 1) }), el('b', { text: x.title })]),
          fixBtn
        ]),
        el('p', { class: 'hint', text: x.why + (x.check ? ' (You were not sure, so it is worth checking.)' : '') + (x.src === 'google' ? ' Found by Google.' : '') }),
        plan
      ]));
    });
    box.appendChild(el('div', { class: 'end-cta' }, [
      el('p', null, [el('b', { text: 'Want these fixed for you?' }), ' Minds On Fire can do it. Every job is priced for your business.']),
      el('button', { type: 'button', class: 'btn primary block big', text: 'Talk to us', onclick: function () { doItForMe(null); } }),
      el('button', { type: 'button', class: 'linkbtn', text: 'Check again', onclick: function () { $('#scanUrl').value = S.url.replace(/^https:\/\//, ''); show('start'); } })
    ]));
  }

  function draftWithAi(x) {
    C.showTab('home');
    var t = $('#chatIn'); t.value = x.ai + (S.trade ? ' I do ' + S.trade.toLowerCase() : '') + (S.area ? ' in ' + S.area : '') + '.';
    t.focus();
  }
  function doItForMe(x) {
    var lines = ['Please help me fix my website ' + S.url + (S.trade ? ' (' + S.trade + (S.area ? ', ' + S.area : '') + ')' : '') + '.'];
    var f = x ? [x] : findings().slice(0, 5);
    if (f.length) { lines.push('Open doors from my Clickopotamus check:'); f.forEach(function (y) { lines.push('- ' + y.title); }); }
    state.contact.need = lines.join('\n'); C.save();
    var n = $('#cNeed'); if (n) n.value = state.contact.need;
    C.showTab('build');
  }

  // ---------- read aloud ----------
  var synth = window.speechSynthesis;
  function readAloud(btn) {
    if (!synth) return;
    if (synth.speaking) { synth.cancel(); setReading(false); return; }
    var panel = Array.prototype.filter.call(document.querySelectorAll('.panel'), function (p) { return !p.hidden; })[0];
    if (!panel) return;
    var parts = [];
    Array.prototype.forEach.call(panel.querySelectorAll('h1, h2, .sub, .peak-num, .peak-label, .finding b, .finding .hint, .q'), function (n) {
      if (n.offsetParent !== null && n.textContent.trim()) parts.push(n.textContent.trim());
    });
    var u = new SpeechSynthesisUtterance(parts.join('. ').replace(/\.\s*\./g, '.'));
    u.lang = 'en-CA'; u.rate = 1; u.onend = u.onerror = function () { setReading(false); };
    setReading(true); synth.speak(u);
  }
  function setReading(on) {
    Array.prototype.forEach.call(document.querySelectorAll('.read-aloud'), function (b) { b.setAttribute('aria-pressed', String(on)); b.lastChild.textContent = on ? 'Stop' : 'Read aloud'; });
  }
  Array.prototype.forEach.call(document.querySelectorAll('.read-aloud'), function (b) {
    if (!synth || C.native) { b.hidden = true; return; }
    b.addEventListener('click', function () { readAloud(b); });
  });
  document.addEventListener('click', function (e) { if (synth && synth.speaking && e.target.closest('[data-tab]')) { synth.cancel(); setReading(false); } });

  // ---------- voice typing ----------
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  Array.prototype.forEach.call(document.querySelectorAll('.mic'), function (b) {
    var target = document.getElementById(b.dataset.for);
    if (!SR || !target || C.native) { b.hidden = true; return; }
    b.addEventListener('click', function () {
      var r = new SR(); r.lang = 'en-CA'; r.interimResults = false; r.maxAlternatives = 1;
      b.classList.add('on'); b.setAttribute('aria-label', 'Listening');
      r.onresult = function (ev) { var t = ev.results[0][0].transcript; target.value = (target.value ? target.value + ' ' : '') + t; target.focus(); };
      r.onend = r.onerror = function () { b.classList.remove('on'); b.setAttribute('aria-label', 'Speak instead of typing'); };
      try { r.start(); } catch (e) { b.classList.remove('on'); }
    });
  });

  // ---------- wire up ----------
  $('#scanGo').addEventListener('click', startScan);
  $('#scanUrl').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); startScan(); } });
  $('#scanBack').addEventListener('click', back);
  $('#scanSample').addEventListener('click', function () {
    S = { url: 'https://example-plumbing.ca', trade: 'Plumbing', area: 'London, ON', sample: true,
      answers: { phone: 'no', quote: 'unsure', area: 'yes', google: 'yes', reviews: 'no', reply: 'no' },
      psi: { status: 'done', speed: 38, seo: 82, lcp: 6.4, fails: ['meta-description', 'image-alt'] }, done: true, at: Date.now() };
    saveScan(); show('result'); renderResult(true);
  });
  if (S && S.done) { if (S.psi && S.psi.status === 'running') S.psi.status = 'busy'; show('result'); renderResult(false); }
  else show('start');

  C.scan = { findings: function () { return S ? findings() : []; }, cleanUrl: cleanUrl, QUESTIONS: QUESTIONS };
})();
