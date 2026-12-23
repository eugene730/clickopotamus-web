/* Clickopotamus "Find customers": paste your website text (or a few lines about your business) and get
   your best customer types, why they would buy, opening lines, ready-made searches and quick site fixes.
   Rule-based and on this device only: nothing is uploaded, no AI model is called, and a web page cannot
   read another website by itself, so the visitor pastes the text. Suggests customer TYPES, never named firms. */
(function () {
  'use strict';
  var C = window.Clickopotamus; if (!C) return;
  var el = C.el;
  function $(s) { return document.querySelector(s); }

  // Each sector: words that identify it, then three customer types with why they buy, an opener and search words.
  var SECTORS = [
    { key: 'hvac', label: 'Heating and cooling', words: ['hvac', 'furnace', 'air condition', 'heat pump', 'ductwork', 'boiler'], seg: [
      ['Property managers with several buildings', 'They need one reliable contractor for repairs, seasonal servicing and tenant calls.', 'Do your buildings have one go-to company for heating and cooling, or is it whoever answers first?', 'property management company'],
      ['Homeowners in older houses', 'Ageing furnaces and rising bills push them to repair, replace or switch to a heat pump.', 'Is your furnace over 15 years old? A quick check can tell you whether to repair or replace.', 'heat pump rebate homeowners'],
      ['Restaurants and small commercial spaces', 'Kitchens and shops lose money every hour the heating or cooling is down.', 'If your cooling stopped on a busy Saturday, who would you call?', 'restaurant']] },
    { key: 'plumbing', label: 'Plumbing', words: ['plumb', 'drain', 'water heater', 'sewer', 'leak', 'backflow'], seg: [
      ['Property managers and landlords', 'Leaks and blocked drains are their most common tenant emergencies.', 'When a tenant calls about a leak at night, who do you send?', 'property management company'],
      ['Restaurants and food businesses', 'Grease traps and drains need regular service to pass inspections.', 'How often is your grease trap serviced, and does anyone remind you?', 'restaurant'],
      ['Home builders and renovators', 'They need a plumber they can book into every job, on schedule.', 'Do you have a plumber who can keep up with your build schedule?', 'home builder renovation contractor']] },
    { key: 'electrical', label: 'Electrical', words: ['electric', 'wiring', 'panel upgrade', 'ev charger', 'lighting', 'generator'], seg: [
      ['Homeowners adding an EV charger or heat pump', 'Both often need a panel upgrade and a licensed install.', 'Thinking about an EV charger? We can check if your panel can take it.', 'EV charger installation'],
      ['Offices and retail units', 'Lighting upgrades cut bills; tenant fit-outs need fast, certified work.', 'When did you last look at your lighting costs?', 'commercial property'],
      ['General contractors', 'They need dependable electricians to keep projects on schedule.', 'Are you looking for an electrician who can take overflow work?', 'general contractor']] },
    { key: 'roofing', label: 'Roofing and exteriors', words: ['roof', 'shingle', 'eavestrough', 'gutter', 'siding', 'flashing'], seg: [
      ['Homeowners after storms', 'Storm damage and insurance claims create urgent, time-limited demand.', 'Did the last storm leave any damage? A free inspection takes 20 minutes.', 'storm damage roof'],
      ['Property managers and condo boards', 'They plan roof replacements years ahead and need reliable quotes.', 'Is a roof replacement in your reserve plan for the next few years?', 'condominium corporation property management'],
      ['Real estate agents', 'A roof problem can stall a sale; agents want a fast inspector they trust.', 'Do your sellers ever get stuck on a roof issue before closing?', 'real estate brokerage']] },
    { key: 'landscaping', label: 'Landscaping and outdoor', words: ['landscap', 'lawn', 'snow removal', 'hardscape', 'garden', 'tree service'], seg: [
      ['Commercial property managers', 'They need year-round grounds care and snow clearing on contract.', 'Who handles your grounds and snow clearing next season?', 'commercial property management'],
      ['Homeowners in newer subdivisions', 'New homes often have bare yards and owners ready to invest.', 'Moved in recently? We can plan your yard in one visit.', 'new home community'],
      ['Condo and townhouse boards', 'Shared grounds need dependable, contracted crews.', 'Is your board happy with its current grounds contractor?', 'condominium corporation']] },
    { key: 'cleaning', label: 'Cleaning', words: ['cleaning', 'janitorial', 'maid', 'carpet clean', 'pressure wash', 'sanitiz'], seg: [
      ['Offices and clinics', 'They need reliable, after-hours cleaning they do not have to manage.', 'Is your current cleaner reliable, or do you check their work every week?', 'office medical clinic'],
      ['Property managers (move-in / move-out)', 'Every tenant change needs a fast, thorough clean.', 'How quickly can you turn a unit around between tenants?', 'property management company'],
      ['Busy families and professionals', 'They trade money for time and stay loyal to a good cleaner.', 'Would a regular clean free up your weekends?', 'residential']] },
    { key: 'construction', label: 'Construction and renovation', words: ['construction', 'renovat', 'remodel', 'contractor', 'framing', 'drywall', 'basement'], seg: [
      ['Homeowners planning a renovation', 'Kitchens, basements and additions are big, planned purchases.', 'Planning a renovation this year? We can give you a clear scope and timeline.', 'home renovation'],
      ['Commercial landlords (tenant fit-outs)', 'Empty units earn nothing until the fit-out is done.', 'How long do your units sit empty while fit-outs are finished?', 'commercial real estate landlord'],
      ['Architects and designers', 'They need builders who follow drawings and keep clients happy.', 'Do you have a builder you trust to deliver your designs as drawn?', 'architect interior designer']] },
    { key: 'auto', label: 'Auto repair and services', words: ['auto repair', 'mechanic', 'collision', 'tire', 'oil change', 'detailing'], seg: [
      ['Local businesses with vans or trucks', 'Fleet downtime costs them jobs; they want priority service.', 'How much does it cost you when one of your vans is off the road?', 'fleet'],
      ['Commuters and families', 'They value honest quotes, reminders and a quick turnaround.', 'Due for a service? Book online in a minute.', 'residential'],
      ['Car dealerships without a full shop', 'They outsource detailing, repairs and inspections.', 'Do you send out detailing or repairs when your shop is full?', 'used car dealership']] },
    { key: 'legal', label: 'Legal services', words: ['law firm', 'lawyer', 'legal', 'attorney', 'paralegal', 'litigation', 'notary'], seg: [
      ['Small business owners', 'Contracts, incorporations and disputes come up every year.', 'When did you last have your standard contracts reviewed?', 'small business'],
      ['Families buying or selling homes', 'Real estate closings need a lawyer on a fixed timeline.', 'Buying or selling soon? We can explain the closing steps in 10 minutes.', 'real estate brokerage'],
      ['People planning wills and estates', 'Life events (new child, retirement) trigger estate planning.', 'Is your will up to date since your last big life change?', 'financial planner']] },
    { key: 'accounting', label: 'Accounting and bookkeeping', words: ['accountant', 'accounting', 'bookkeep', 'cpa', 'tax return', 'payroll'], seg: [
      ['Owner-run businesses doing their own books', 'They lose evenings to bookkeeping and worry about tax deadlines.', 'How many hours a month do you spend on your own books?', 'small business'],
      ['Contractors and trades', 'Job costing, HST/GST and payroll get messy as they grow.', 'Do you know which jobs actually made money last year?', 'contractor'],
      ['Startups and new incorporations', 'They need clean books early for funding and taxes.', 'Just incorporated? Setting up the books right now saves a lot later.', 'startup']] },
    { key: 'dental', label: 'Dental and health clinics', words: ['dental', 'dentist', 'clinic', 'physiotherap', 'chiropract', 'optometr', 'massage therap'], seg: [
      ['Families with children', 'They want one nearby clinic with easy booking and reminders.', 'Looking for a family clinic that books online?', 'family'],
      ['Local employers', 'Staff with benefits plans want convenient, nearby care.', 'Would your team use a clinic that offers early and late appointments?', 'employer'],
      ['Seniors and retirees', 'They need regular care and clear, friendly communication.', 'Is it easy for you to get appointments when you need them?', 'retirement community']] },
    { key: 'realestate', label: 'Real estate', words: ['real estate', 'realtor', 'brokerage', 'listing', 'mortgage', 'property for sale'], seg: [
      ['First-time buyers', 'They need guidance and stay loyal to the agent who helps them.', 'Thinking about your first home? Here is what to sort out first.', 'first time home buyer'],
      ['Downsizing homeowners', 'Empty-nesters selling large family homes.', 'Has your home started to feel too big?', 'retirement community'],
      ['Investors and landlords', 'They buy repeatedly and value deal flow and numbers.', 'Are you looking for your next rental property?', 'real estate investor']] },
    { key: 'restaurant', label: 'Food and hospitality', words: ['restaurant', 'cafe', 'catering', 'bakery', 'menu', 'bistro', 'takeout'], seg: [
      ['Local offices (catering and team lunches)', 'Offices order regularly for meetings and events.', 'Do you order lunch for meetings? We can make it one easy call.', 'office'],
      ['Event planners and venues', 'They need dependable food partners for weddings and events.', 'Are you looking for a caterer for next season?', 'event planner wedding venue'],
      ['Nearby residents', 'Regulars want easy ordering, specials and loyalty perks.', 'Have you tried our new menu?', 'residential']] },
    { key: 'it', label: 'IT and software', words: ['software', 'it support', 'managed services', 'cybersecurity', 'web development', 'app development', 'saas', 'cloud'], seg: [
      ['Small firms without an IT person', 'They lose time to slow computers, email problems and backups.', 'Who fixes things when the computers or email stop working?', 'small business'],
      ['Professional offices (law, accounting, clinics)', 'They hold client data and must keep it safe and backed up.', 'If your files were locked by ransomware tomorrow, how fast could you recover?', 'law firm accounting firm clinic'],
      ['Growing companies on spreadsheets', 'Their manual processes break as they hire.', 'Which spreadsheet would hurt most if it broke tomorrow?', 'growing company']] },
    { key: 'marketing', label: 'Marketing and design', words: ['marketing', 'branding', 'seo', 'social media', 'graphic design', 'advertising', 'web design'], seg: [
      ['Trades and home-service businesses', 'They rely on calls and need a site and reviews that win jobs.', 'Where do most of your new jobs come from today?', 'contractor home services'],
      ['New businesses', 'They need a brand, website and first customers fast.', 'Just opened? We can help you get found locally.', 'new business'],
      ['Clinics and professional services', 'They compete on trust, reviews and local search.', 'How do new clients usually find you?', 'clinic professional services']] },
    { key: 'fitness', label: 'Fitness and wellness', words: ['gym', 'fitness', 'personal train', 'yoga', 'pilates', 'salon', 'spa', 'barber'], seg: [
      ['Local employers (wellness perks)', 'Group memberships and classes help them keep staff.', 'Do you offer your team any wellness perks?', 'employer'],
      ['Busy professionals nearby', 'They want early, late and easy online booking.', 'Can you book a session in under a minute?', 'residential'],
      ['New residents', 'People who just moved look for a new gym, salon or clinic.', 'New to the area? Your first visit is on us.', 'new home community']] },
    { key: 'logistics', label: 'Transport and logistics', words: ['logistics', 'trucking', 'freight', 'courier', 'delivery', 'warehous', 'moving company'], seg: [
      ['Manufacturers and distributors', 'They need reliable, regular freight capacity.', 'Are you happy with your on-time delivery rate?', 'manufacturer distributor'],
      ['Online shops', 'Fast, cheap local delivery wins them customers.', 'How long does local delivery take for your orders today?', 'ecommerce'],
      ['Builders and suppliers', 'Materials need to arrive on site on time.', 'Do late deliveries ever hold up your sites?', 'building supply']] },
    { key: 'manufacturing', label: 'Manufacturing', words: ['manufactur', 'fabricat', 'machining', 'cnc', 'welding', 'production'], seg: [
      ['Companies outsourcing parts', 'They want dependable suppliers with consistent quality.', 'Are you looking for a second supplier for any parts?', 'OEM'],
      ['Construction and agriculture firms', 'They need custom fabrication and quick repairs.', 'Who do you call for custom or repair fabrication?', 'construction agriculture'],
      ['Product startups', 'They need prototypes and small production runs.', 'Moving from prototype to first production run?', 'hardware startup']] },
    { key: 'consulting', label: 'Consulting and coaching', words: ['consult', 'coaching', 'advisory', 'training', 'workshop', 'strategy'], seg: [
      ['Owner-led firms with 10-50 staff', 'Owners feel stuck running everything themselves.', 'What would you fix first if you had an extra day a week?', 'small business'],
      ['Teams going through change', 'New systems, growth or leadership changes need outside help.', 'What change is your team finding hardest right now?', 'company'],
      ['Associations and chambers', 'They buy workshops and speakers for their members.', 'Do you run training sessions for your members?', 'chamber of commerce association']] }
  ];
  var GENERIC = { key: 'general', label: 'General business', seg: [
    ['Local small businesses', 'They buy from people they trust and who are easy to reach.', 'What is the one thing slowing your business down this month?', 'small business'],
    ['Property managers and landlords', 'They manage many sites and need dependable suppliers.', 'Who do you call first when something needs fixing at one of your sites?', 'property management company'],
    ['Professional offices', 'They pay for reliability and fast responses.', 'How easy is it for clients to get a quick answer from you?', 'professional services']] };

  // Quick site checks, based only on the text that was pasted
  var CHECKS = [
    { test: /(\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/, good: 'A phone number is on the page.', fix: 'Put your phone number at the top of every page, tap-to-call on phones.' },
    { test: /[^\s@]+@[^\s@]+\.[a-z]{2,}/i, good: 'An email address is on the page.', fix: 'Add an email address or a short contact form.' },
    { test: /\b(book|booking|schedule|appointment|free quote|get a quote|request a quote|estimate)\b/i, good: 'Visitors can ask for a quote or book.', fix: 'Add a clear "Get a quote" or "Book now" button. It is the step most sites miss.' },
    { test: /\b(review|testimonial|rated|stars?|google reviews|what our (clients|customers) say)\b/i, good: 'Reviews or testimonials are shown.', fix: 'Show 3 recent reviews with names. Trust wins the first call.' },
    { test: /\b(serving|service area|we serve|areas we serve|located in|proudly serving)\b/i, good: 'Your service area is stated.', fix: 'Say which towns or areas you serve, so local searches find you.' },
    { test: /\b(24\/7|24 hours|emergency|same[- ]day|next[- ]day)\b/i, good: 'Response time or emergency service is mentioned.', fix: 'Say how fast you respond (same day, 24/7). Speed sells.' },
    { test: /\b(licensed|insured|certified|accredited|warranty|guarantee)\b/i, good: 'Licences, insurance or guarantees are mentioned.', fix: 'Mention licences, insurance or a guarantee near the top.' },
    { test: /\b(financing|payment plans?|monthly payments?)\b/i, good: 'Financing or payment options are mentioned.', fix: 'If you offer financing or payment plans, say so. It removes a big reason to wait.', optional: true }
  ];

  function lower(s) { return String(s || '').toLowerCase(); }
  function scoreSectors(text) {
    var t = ' ' + lower(text) + ' ';
    return SECTORS.map(function (s) {
      var n = 0; s.words.forEach(function (w) { var i = -1; while ((i = t.indexOf(w, i + 1)) >= 0) n++; });
      return { s: s, n: n };
    }).filter(function (x) { return x.n > 0; }).sort(function (a, b) { return b.n - a.n; });
  }
  function findPlace(text) {
    var re = /\b(?:[Ss]erving|[Ll]ocated in|[Bb]ased in|[Aa]cross|[Tt]hroughout|[Ss]ervice area:?|in)\s+(?:the\s+)?([A-Z][a-zA-Z'-]+(?:,? [A-Z][a-zA-Z'-]+){0,2})/g, m, stop = /^(Our|We|The|Your|Business|Since|And|Microsoft|Google)$/;
    while ((m = re.exec(String(text)))) { var p = m[1].replace(/[ ,]+$/, ''); if (!stop.test(p.split(/[ ,]/)[0])) return p; }
    return '';
  }
  function cleanUrl(u) {
    u = String(u || '').trim(); if (!u) return '';
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    try { var x = new URL(u); return (x.protocol === 'https:' || x.protocol === 'http:') && /\./.test(x.hostname) ? x.hostname.replace(/^www\./, '') : ''; } catch (e) { return ''; }
  }
  function gUrl(q) { return 'https://www.google.com/search?q=' + encodeURIComponent(q); }
  function liUrl(q) { return 'https://www.linkedin.com/search/results/companies/?keywords=' + encodeURIComponent(q); }

  function analyse(text, region, site) {
    var ranked = scoreSectors(text);
    var top = ranked[0] ? ranked[0].s : GENERIC;
    var also = ranked.slice(1, 3).map(function (x) { return x.s.label; });
    var place = (region || '').trim() || findPlace(text);
    var checks = CHECKS.map(function (c) { var ok = c.test.test(text); return { ok: ok, text: ok ? c.good : c.fix, optional: c.optional }; })
      .filter(function (c) { return c.ok || !c.optional; });
    var words = lower(text).split(/\s+/).filter(Boolean).length;
    return { sector: top, matched: !!ranked[0], also: also, place: place, site: site, checks: checks, words: words };
  }

  function segCard(seg, r, i) {
    var who = seg[0], why = seg[1], opener = seg[2], kw = seg[3];
    var q = kw + (r.place ? ' ' + r.place : '');
    return el('div', { class: 'cf-seg card' }, [
      el('div', { class: 'cf-num', text: String(i + 1) }),
      el('h3', { text: who }),
      el('p', null, [el('b', { text: 'Why they buy: ' }), why]),
      el('p', null, [el('b', { text: 'Opening line: ' }), el('q', { text: opener })]),
      el('div', { class: 'row gap wrap-row cf-actions' }, [
        el('a', { class: 'btn ghost sm', href: gUrl(q), target: '_blank', rel: 'noopener noreferrer', text: 'Search Google' }),
        el('a', { class: 'btn ghost sm', href: liUrl(q), target: '_blank', rel: 'noopener noreferrer', text: 'Search LinkedIn' }),
        el('button', { class: 'btn primary sm', type: 'button', text: 'Build a lead list', onclick: function () {
          $('#lTrade').value = kw.split(' ').slice(0, 3).join(' '); $('#lCity').value = r.place || $('#lCity').value; C.showTab('leads');
          C.toast('Search filled in. Press Search.');
        } })
      ])
    ]);
  }
  function reportText(r) {
    var L = ['Customer Finder report' + (r.site ? ' for ' + r.site : ''), '', 'Business type: ' + r.sector.label + (r.place ? ' · Area: ' + r.place : ''), '', 'Best customer types:'];
    r.sector.seg.forEach(function (s, i) { L.push((i + 1) + '. ' + s[0], '   Why: ' + s[1], '   Opening line: "' + s[2] + '"', '   Search: ' + s[3] + (r.place ? ' ' + r.place : '')); });
    L.push('', 'Website checks (from the text pasted):');
    r.checks.forEach(function (c) { L.push((c.ok ? '[ok] ' : '[fix] ') + c.text); });
    L.push('', 'Made with Clickopotamus by Minds On Fire');
    return L.join('\n');
  }
  var last = null;
  function render(r) {
    last = r;
    var out = $('#cfOut'); out.textContent = ''; out.hidden = false;
    var fixes = r.checks.filter(function (c) { return !c.ok; }).length;
    out.appendChild(el('div', { class: 'stats' }, [
      el('div', { class: 'stat' }, [el('b', { text: r.sector.label }), el('span', { text: r.matched ? 'Business type we read' : 'Could not tell. Add more text.' })]),
      el('div', { class: 'stat' }, [el('b', { text: r.place || 'Not found' }), el('span', { text: 'Area' })]),
      el('div', { class: 'stat' }, [el('b', { text: String(fixes) }), el('span', { text: fixes === 1 ? 'Quick fix for your site' : 'Quick fixes for your site' })])
    ]));
    if (r.also.length) out.appendChild(el('p', { class: 'hint', text: 'Also mentioned: ' + r.also.join(', ') + '.' }));
    if (r.words < 40) out.appendChild(el('p', { class: 'hint', text: 'Tip: paste more text from your homepage and services page for a sharper result.' }));
    out.appendChild(el('h2', { text: 'Your best customers' }));
    var g = el('div', { class: 'cf-grid' }); r.sector.seg.forEach(function (s, i) { g.appendChild(segCard(s, r, i)); }); out.appendChild(g);
    out.appendChild(el('h2', { text: 'Your website' }));
    var ul = el('ul', { class: 'cf-checks card' });
    r.checks.forEach(function (c) { ul.appendChild(el('li', { class: c.ok ? 'ok' : 'fix' }, [el('span', { class: 'cf-mark', 'aria-hidden': 'true', text: c.ok ? '✓' : '!' }), el('span', { class: 'sr', text: c.ok ? 'Done: ' : 'To fix: ' }), c.text])); });
    out.appendChild(ul);
    out.appendChild(el('p', { class: 'hint', text: 'Checked only against the text you pasted, not the live site.' }));
    out.appendChild(el('div', { class: 'cta-inline' }, [
      el('span', { text: 'Want these customers to find you, or help reaching them?' }),
      el('button', { class: 'btn ghost sm', type: 'button', text: 'Copy report', onclick: copyReport }),
      el('button', { class: 'btn primary sm', type: 'button', text: 'Talk to us', onclick: askUs })
    ]));
  }
  function copyReport() {
    if (!last) return;
    if (C.account && !C.account.require('copy your report', copyReport)) return;
    var t = reportText(last);
    if (C.native && window.AndroidDB.copyText) { C.toast(window.AndroidDB.copyText(t) ? 'Report copied' : 'Copy failed'); return; }
    if (C.framed || !(navigator.clipboard && navigator.clipboard.writeText)) { C.offerCopy('Customer Finder report', t); return; }
    navigator.clipboard.writeText(t).then(function () { C.toast('Report copied'); }, function () { C.offerCopy('Customer Finder report', t); });
  }
  function askUs() {
    var need = $('#cNeed');
    var line = 'Help me win more ' + last.sector.seg[0][0].toLowerCase() + (last.site ? ' (my site: ' + last.site + ')' : '') + '.';
    if (need.value.indexOf(line) < 0) need.value = (need.value ? need.value + '\n' : '') + line;
    C.state.contact.need = need.value; C.save(); C.showTab('build');
  }
  function run() {
    var text = $('#cfText').value.trim(), site = cleanUrl($('#cfUrl').value), region = $('#cfArea').value.trim(), err = $('#cfErr');
    err.textContent = '';
    if ($('#cfUrl').value.trim() && !site) { err.textContent = 'That link does not look right. Try something like yourbusiness.com'; return; }
    if (text.split(/\s+/).filter(Boolean).length < 8) { err.textContent = 'Paste a few lines from your website, or describe what you sell and who buys it (at least a sentence or two).'; $('#cfText').focus(); return; }
    C.state.finder = { url: $('#cfUrl').value.trim().slice(0, 200), area: region.slice(0, 80), text: text.slice(0, 8000) }; C.save();
    render(analyse(text, region, site));
    $('#cfOut').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function sample() {
    $('#cfUrl').value = 'example-heating.ca'; $('#cfArea').value = 'London, ON';
    $('#cfText').value = 'Family-owned heating and cooling company proudly serving London and area since 2009. Furnace repair and installation, heat pumps, air conditioning and ductwork. Licensed and insured. Call 519-555-0100.';
    run();
  }
  var f = C.state.finder;
  if (f && typeof f === 'object') { $('#cfUrl').value = String(f.url || ''); $('#cfArea').value = String(f.area || ''); $('#cfText').value = String(f.text || ''); }
  $('#cfRun').addEventListener('click', run);
  $('#cfSample').addEventListener('click', sample);
  C.finder = { analyse: analyse, reportText: reportText, cleanUrl: cleanUrl };
})();
