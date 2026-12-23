/* Clickopotamus "Live AI" agent, powered by AI Connect (TensorPass, open source, Apache-2.0).
   Answers run on the visitor's own AI (ChatGPT, Claude, Gemini, OpenRouter) through AI Wallet or a web sign-in,
   so Clickopotamus pays nothing per answer and holds no provider key.
   With a TensorPass site key, visitors with no AI account also get TensorPass's free answers (3 a day per site).

   SITE_KEY: empty until Eugene creates one for the live domain (`npx @tensorpass/aiconnect site-key <domain>`).
   Web version only: inside the Android app's WebView, AI Connect can only link to the wallet install page. */
(function () {
  'use strict';
  var C = window.Clickopotamus; if (!C || !C.account) return;
  var SITE_KEY = '';                                   // public key, e.g. 'tpk_...'; leave empty for demo mode
  var SCRIPT = 'https://cdn.jsdelivr.net/npm/@tensorpass/aiconnect-elements@0.1.24/dist/aiconnect-elements.js';
  var INTEGRITY = 'sha384-HeYWx5Sji25+eoOve57kbf4h5JGEcVHbDjCTiJpnil12uMUrf2vIJ0/31cMQo0cW';   // exact bytes of 0.1.24; the browser refuses a changed file
  function $(s) { return document.querySelector(s); }
  // needs a real https page of our own: hidden in the app, on file:// and inside sandboxed frames (they block AI calls)
  var available = !C.native && location.protocol !== 'file:' && !C.framed || window.CLK_FORCE_LIVE === true;

  var SYSTEM = [
    'You are the Clickopotamus assistant, made by Minds On Fire, a software and automation company in Woodstock, Ontario serving Canada and the US.',
    'Help small business owners with practical tasks: drafting emails and texts, summarising text, planning automations and simple apps, and finding leads.',
    'Keep answers short, warm and plain. Use the tools when they fit: find_leads for lead lists (results are sample data in this demo, say so), create_automation to put an automation in the user\'s workstation.',
    'Never quote prices, discounts or delivery dates: say Minds On Fire prices every project for the client and the user can send a request from the Talk to us page.',
    'Never invent facts, results, reviews or contact details.'
  ].join(' ');

  var tools = {
    listTools: function () {
      return Promise.resolve([
        { name: 'find_leads', description: 'Build a list of businesses of one type in one place. Demo: returns sample businesses. Uses the free lead allowance.',
          inputSchema: { type: 'object', properties: { trade: { type: 'string', description: 'Type of business, e.g. HVAC' }, place: { type: 'string', description: 'City or region' } }, required: ['trade', 'place'] } },
        { name: 'list_automation_templates', description: 'List the ready-made automation templates with their keys.',
          inputSchema: { type: 'object', properties: {} } },
        { name: 'create_automation', description: 'Add an automation to the user\'s workstation from a template key, with an optional name.',
          inputSchema: { type: 'object', properties: { template: { type: 'string', description: 'Template key from list_automation_templates' }, name: { type: 'string' } }, required: ['template'] } }
      ]);
    },
    callTool: function (name, args) {
      args = args || {};
      if (name === 'find_leads') {
        $('#lTrade').value = String(args.trade || '').slice(0, 60);
        $('#lCity').value = String(args.place || '').slice(0, 60);
        var n = C.chat && C.chat.runSearch ? C.chat.runSearch() : 0;
        if (!n) return Promise.resolve(JSON.stringify({ error: 'The free lead allowance is used up. The user can request an upgrade.' }));
        return Promise.resolve(JSON.stringify({ note: 'Sample businesses (demo data). Full list on the Find leads page.', count: n, leads: C.chat.lastLeads().slice(0, 5) }));
      }
      if (name === 'list_automation_templates') {
        return Promise.resolve(JSON.stringify(C.TEMPLATES.map(function (t) { return { key: t.key, name: t.name }; })));
      }
      if (name === 'create_automation') {
        if (C.state.autos.length >= 50) return Promise.resolve(JSON.stringify({ error: 'The workstation already has 50 automations. Ask the user to delete some first.' }));
        var tp = C.TEMPLATES.filter(function (t) { return t.key === args.template; })[0];
        if (!tp) return Promise.reject(new Error('Unknown template ' + args.template));
        var a = C.fromTemplate(tp.key, args.name ? { name: String(args.name).slice(0, 80) } : null);
        C.state.autos.unshift(a); C.state.current = a.id; C.save(); C.renderStudio();
        return Promise.resolve(JSON.stringify({ created: a.name, where: 'Automations page' }));
      }
      return Promise.reject(new Error('Unknown tool ' + name));
    }
  };

  var mounted = false;
  function mount() {
    if (mounted) return; mounted = true;
    var box = $('#liveAi');
    var chat = document.createElement('aiconnect-chat');
    chat.setAttribute('variant', 'inline');
    chat.setAttribute('system', SYSTEM);
    chat.setAttribute('heading', 'Live AI');
    chat.setAttribute('placeholder', 'Ask anything, e.g. Plan a follow-up for quotes that go quiet');
    chat.setAttribute('suggestions', JSON.stringify(['Write a reminder for an unpaid invoice', 'Find HVAC businesses in London, ON', 'Set up a quote follow-up automation']));
    chat.setAttribute('tool-labels', JSON.stringify({ find_leads: 'Finding leads', list_automation_templates: 'Checking templates', create_automation: 'Adding to Automations' }));
    chat.setAttribute('footer', 'Answers run on your own AI account. Lead results are sample data in this demo.');
    chat.setAttribute('credit', '');
    if (SITE_KEY) chat.setAttribute('site-key', SITE_KEY);
    chat.tools = tools;
    box.appendChild(chat);
    var s = document.createElement('script');
    s.src = SCRIPT; s.defer = true; s.integrity = INTEGRITY; s.crossOrigin = 'anonymous'; s.referrerPolicy = 'no-referrer';
    s.onerror = function () { box.innerHTML = ''; box.appendChild(C.el('p', { class: 'hint', text: 'Live AI could not load. Check your internet connection and try again.' })); mounted = false; };
    document.head.appendChild(s);
  }
  function show(on) {
    $('#home').classList.toggle('live', on);
    $('#liveAi').hidden = !on;
    if (on) mount();
  }

  C.liveAi = { available: available, show: show };
  C.account.renderAgents();
})();
