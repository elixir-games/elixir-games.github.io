/*
 * Elixir Games consent manager (EU GDPR / ePrivacy).
 *
 * - Nothing optional loads until the visitor chooses. The Meta Pixel loads only
 *   with "Marketing" consent; its ID comes from data-meta-pixel on this <script>.
 * - First layer: a banner with equally weighted "Reject all" and "Accept all".
 *   Second layer: settings with one switch per category. Both are native <dialog>s.
 * - The choice is kept in localStorage ("eg-consent") for 12 months, then asked again.
 * - Any element with data-consent-open, or a link to #cookie-settings, reopens the
 *   settings, so consent can be withdrawn as easily as it was given.
 */
(function () {
  'use strict';

  var STORAGE_KEY = 'eg-consent';
  var VERSION = 1;                                 // bump when categories change, to ask again
  var MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;      // ask again after 12 months
  var META_COOKIES = ['_fbp', '_fbc'];

  var script = document.currentScript;
  var pixelId = script ? script.getAttribute('data-meta-pixel') : null;
  var pixelLoaded = false;
  var memoryChoice = null;                         // used when localStorage is blocked
  var banner, settings, marketingSwitch;

  // ------------------------------------------------------------ stored choice

  function readChoice() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return memoryChoice;
      var choice = JSON.parse(raw);
      if (!choice || choice.v !== VERSION || typeof choice.marketing !== 'boolean') return null;
      var age = Date.now() - new Date(choice.ts).getTime();
      if (!(age >= 0 && age < MAX_AGE_MS)) return null;
      return choice;
    } catch (e) {
      return memoryChoice;
    }
  }

  function saveChoice(marketing) {
    var choice = { v: VERSION, necessary: true, marketing: marketing, ts: new Date().toISOString() };
    memoryChoice = choice;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(choice)); } catch (e) {}
    return choice;
  }

  // ------------------------------------------------------------ Meta Pixel

  function loadMetaPixel() {
    if (!pixelId || pixelLoaded) return;
    pixelLoaded = true;
    /* Standard Meta Pixel loader, run only after consent. */
    !function (f, b, e, v, n, t, s) {
      if (f.fbq) return; n = f.fbq = function () {
        n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
      };
      if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0';
      n.queue = []; t = b.createElement(e); t.async = !0;
      t.src = v; s = b.getElementsByTagName(e)[0];
      s.parentNode.insertBefore(t, s);
    }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    window.fbq('consent', 'grant');
    window.fbq('init', pixelId);
    window.fbq('track', 'PageView');
  }

  function stopMetaPixel() {
    if (typeof window.fbq === 'function') {
      try { window.fbq('consent', 'revoke'); } catch (e) {}
    }
    META_COOKIES.forEach(deleteCookie);
  }

  function deleteCookie(name) {
    var host = location.hostname;
    var parts = host.split('.');
    var domains = ['', host, '.' + host];
    if (parts.length > 2) domains.push('.' + parts.slice(-2).join('.'));
    domains.forEach(function (domain) {
      document.cookie = name + '=; Max-Age=0; path=/' + (domain ? '; domain=' + domain : '');
    });
  }

  function apply(choice) {
    if (choice && choice.marketing) loadMetaPixel();
    else stopMetaPixel();
  }

  // ------------------------------------------------------------ dialogs

  var BANNER_HTML =
    '<dialog class="eg-consent eg-consent-banner" aria-labelledby="eg-consent-title" aria-describedby="eg-consent-desc">' +
      '<div class="eg-consent-text">' +
        '<h2 id="eg-consent-title" class="eg-consent-title" tabindex="-1" autofocus>Cookies and privacy</h2>' +
        '<p id="eg-consent-desc">With your consent, we use the Meta Pixel to measure our ads. It sets a cookie and shares details of your visit with Meta. ' +
        'Necessary browser storage only remembers your choices. You can change your mind any time under “Cookie settings” in the footer. ' +
        '<a href="/privacy.html#cookies">Privacy Policy</a></p>' +
      '</div>' +
      '<div class="eg-consent-actions">' +
        '<button type="button" class="eg-consent-btn eg-consent-choice" data-consent-action="reject">Reject all</button>' +
        '<button type="button" class="eg-consent-btn eg-consent-choice" data-consent-action="accept">Accept all</button>' +
        '<button type="button" class="eg-consent-btn eg-consent-secondary" data-consent-action="settings">Settings</button>' +
      '</div>' +
    '</dialog>';

  var SETTINGS_HTML =
    '<dialog class="eg-consent eg-consent-settings" aria-labelledby="eg-settings-title">' +
      '<h2 id="eg-settings-title" class="eg-consent-title" tabindex="-1" autofocus>Cookie settings</h2>' +
      '<p>Choose which optional technologies we may use on this website. Your choice applies to every page and is kept for 12 months. ' +
      '<a href="/privacy.html#cookies">Privacy Policy</a></p>' +
      '<section class="eg-consent-category" aria-labelledby="eg-cat-necessary">' +
        '<div class="eg-consent-category-head">' +
          '<h3 id="eg-cat-necessary">Necessary</h3>' +
          '<span class="eg-consent-always">Always on</span>' +
        '</div>' +
        '<p>Remembers your consent choice and, if you pick one, your light or dark theme. Kept only in your browser and never sent to us.</p>' +
      '</section>' +
      '<section class="eg-consent-category" aria-labelledby="eg-cat-marketing">' +
        '<div class="eg-consent-category-head">' +
          '<h3 id="eg-cat-marketing"><label for="eg-consent-marketing">Marketing</label></h3>' +
          '<input type="checkbox" role="switch" id="eg-consent-marketing" class="eg-consent-switch" aria-describedby="eg-cat-marketing-desc">' +
        '</div>' +
        '<p id="eg-cat-marketing-desc">Meta Pixel, by Meta Platforms Ireland Ltd. Measures how our ads perform and helps show our games to people who may like them. ' +
        'Sets the _fbp cookie for up to 90 days and sends details of your visit to Meta, which may process them in the United States.</p>' +
      '</section>' +
      '<div class="eg-consent-actions">' +
        '<button type="button" class="eg-consent-btn eg-consent-choice" data-consent-action="reject">Reject all</button>' +
        '<button type="button" class="eg-consent-btn eg-consent-choice" data-consent-action="accept">Accept all</button>' +
        '<button type="button" class="eg-consent-btn eg-consent-secondary" data-consent-action="save">Save choices</button>' +
      '</div>' +
    '</dialog>';

  function build() {
    if (banner) return;
    var holder = document.createElement('div');
    holder.innerHTML = BANNER_HTML + SETTINGS_HTML;
    banner = holder.children[0];
    settings = holder.children[1];
    marketingSwitch = settings.querySelector('#eg-consent-marketing');
    document.body.appendChild(banner);
    document.body.appendChild(settings);
    banner.addEventListener('click', onAction);
    settings.addEventListener('click', onAction);
    // Esc or closing settings without a decision brings the banner back.
    settings.addEventListener('close', function () {
      if (!readChoice()) openDialog(banner, false);
    });
  }

  function openDialog(dialog, modal) {
    if (dialog.open) return;
    if (typeof dialog.showModal === 'function') {
      if (modal) dialog.showModal(); else dialog.show();
    } else {
      dialog.setAttribute('open', '');
    }
  }

  function closeDialog(dialog) {
    if (!dialog || !dialog.open) return;
    if (typeof dialog.close === 'function') dialog.close(); else dialog.removeAttribute('open');
  }

  function openSettings() {
    build();
    var choice = readChoice();
    marketingSwitch.checked = !!(choice && choice.marketing);
    closeDialog(banner);
    openDialog(settings, true);
  }

  function decide(marketing) {
    var choice = saveChoice(marketing);
    closeDialog(banner);
    closeDialog(settings);
    apply(choice);
  }

  function onAction(event) {
    var button = event.target.closest('[data-consent-action]');
    if (!button) return;
    var action = button.getAttribute('data-consent-action');
    if (action === 'accept') decide(true);
    else if (action === 'reject') decide(false);
    else if (action === 'save') decide(marketingSwitch.checked);
    else if (action === 'settings') openSettings();
  }

  // ------------------------------------------------------------ start

  document.addEventListener('click', function (event) {
    var opener = event.target.closest('[data-consent-open], a[href="#cookie-settings"]');
    if (!opener) return;
    event.preventDefault();
    openSettings();
  });

  var choice = readChoice();
  apply(choice);
  if (location.hash === '#cookie-settings') {
    openSettings();
  } else if (!choice) {
    build();
    openDialog(banner, false);
  }

  window.egConsent = { open: openSettings, get: readChoice };
})();
