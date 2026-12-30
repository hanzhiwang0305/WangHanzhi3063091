/* 王翰芝 · 3D 個人簡歷 — interface, cards, bilingual content, reading mode */
(function () {
  'use strict';

  var CV = window.CV;
  var T = function (key) { return (CV.ui[state.lang] && CV.ui[state.lang][key]) || key; };
  var state = {
    lang: 'zh',
    theme: 'day',
    stop: 0,
    target: -1,
    started: false,
    overview: true,
    cardOpen: false,
    reading: false,
    deckOpen: false,
    sound: false,
    hover: -1,
    traveling: false,
    reduced: false,
    lastStop: 0,
    direction: 1
  };

  var world = null;
  var navToken = 0;
  var deckReturn = null;
  var lastFocused = null;
  var lightboxReturn = null;
  var toastTimer = null;
  var lastWheel = 0;
  var ambience = null;

  var el = {};

  function $(id) { return document.getElementById(id); }
  function qsa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function icon(name, cls) {
    return '<svg class="icon ' + (cls || '') + '" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
  }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function sectionAt(i) { return CV.sections[i] || CV.sections[0]; }
  function lastNo() { return CV.sections[CV.sections.length - 1].no; }
  function dataFor(id) { return CV.data[id]; }
  function langData(id) { var d = dataFor(id); return d ? d[state.lang] : null; }

  function stored(key, fallback) {
    try { var v = localStorage.getItem(key); return v == null ? fallback : v; } catch (e) { return fallback; }
  }
  function store(key, value) {
    try { localStorage.setItem(key, value); } catch (e) { /* file:// or private mode */ }
  }

  // ------------------------------------------------------------------
  // Boot
  // ------------------------------------------------------------------
  function boot() {
    var initialHash = (location.hash || '').replace('#', '');
    var urlParams = new URLSearchParams(location.search);
    el.canvas = $('scene');
    el.app = $('app');
    el.intro = $('intro');
    el.card = $('card');
    el.cardBody = $('cardBody');
    el.cardNo = $('cardNo');
    el.cardKicker = $('cardKicker');
    el.cardCount = $('cardCount');
    el.cardFootPrev = document.querySelector('.card-foot [data-action="prev"]');
    el.cardFootNext = document.querySelector('.card-foot [data-action="next"]');
    el.prevLabel = $('prevLabel');
    el.nextLabel = $('nextLabel');
    el.railList = $('railList');
    el.railCaption = $('railCaption');
    el.railProgress = $('railProgress');
    el.dock = $('dock');
    el.dockPrev = document.querySelector('.dock-btn[data-action="prev"]');
    el.dockNext = document.querySelector('.dock-btn[data-action="next"]');
    el.deck = $('deck');
    el.deckList = $('deckList');
    el.deckBtn = document.querySelector('.deck-btn');
    el.dockNo = $('dockNo');
    el.dockName = $('dockName');
    el.dockFill = $('dockFill');
    el.dockHint = $('dockHint');
    el.driveDash = $('driveDash');
    el.dashSpeed = $('dashSpeed');
    el.dashArc = $('dashArc');
    el.dashNeedle = $('dashNeedle');
    el.dashDest = $('dashDest');
    el.dashProgress = $('dashProgress');
    el.dashMeta = $('dashMeta');
    el.dashPrev = $('dashPrev');
    el.dashNext = $('dashNext');
    el.hoverChip = $('hoverChip');
    el.hoverNo = $('hoverNo');
    el.hoverName = $('hoverName');
    el.reader = $('reader');
    el.readerPaper = $('readerPaper');
    el.readerTitle = $('readerTitle');
    el.readerSub = $('readerSub');
    el.lightbox = $('lightbox');
    el.lightboxVideo = $('lightboxVideo');
    el.lightboxImageHost = $('lightboxImageHost');
    el.lightboxCap = $('lightboxCap');
    el.lightboxClose = $('lightboxClose');
    el.toast = $('toast');
    el.fallback = $('fallback');
    el.fallbackText = $('fallbackText');
    el.preloader = $('preloader');

    state.lang = stored('whz-lang', 'zh');
    state.theme = stored('whz-theme', 'day');
    if (urlParams.get('lang') === 'en' || urlParams.get('lang') === 'zh') state.lang = urlParams.get('lang');
    if (urlParams.get('theme') === 'night' || urlParams.get('theme') === 'day') state.theme = urlParams.get('theme');
    state.reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.documentElement.dataset.theme = state.theme;
    document.documentElement.dataset.lang = state.lang;
    document.documentElement.dataset.sound = 'off';
    var metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', state.theme === 'night' ? '#080f1d' : '#e7eef0');

    buildRail();
    renderReader();
    applyLanguage();
    bindEvents();

    try {
      world = window.createWorld(el.canvas, {
        onError: function (err) { console.error('3D init failed', err); }
      });
    } catch (err) {
      console.error(err);
    }
    if (!world) {
      fallback(new Error('WebGL unavailable'));
      return;
    }

    world.onSelect(function (stop) {
      if (state.reading) return;
      if (stop === 999) { if (!state.cardOpen) next(); return; }
      if (stop === -999) { if (!state.cardOpen) prev(); return; }
      if (!state.started) { startAt(stop); return; }
      goTo(stop);
    });
    world.onHover(function (i) { showHover(i); });
    world.onArrive(function () { /* handled by goTo promise */ });
    world.onDrive(function (d) { updateDriveDash(d); });

    if (state.theme === 'night') world.setTheme(true);

    var hashIsSection = CV.sections.some(function (s) { return s.id === initialHash; });
    var wantsDirect = hashIsSection || urlParams.get('start') === '1' || urlParams.get('instant') === '1';
    if (!wantsDirect && world.entryPreview) world.entryPreview();

    var minWait = wait(state.reduced ? 250 : 1150);
    Promise.all([minWait, document.fonts ? document.fonts.ready : Promise.resolve()]).then(function () {
      document.body.classList.add('is-ready');
      el.intro.classList.add('is-visible');
      if (urlParams.get('instant') === '1') document.documentElement.classList.add('instant');
      var idx = CV.sections.findIndex(function (s) { return s.id === initialHash; });
      // Deep link wins over ?start=1: only a hash that hits a real section id
      // is authoritative; starting from 01 is the fallback when there is none.
      var hashHit = idx >= 0;
      var initialStop = hashHit ? idx : (urlParams.get('start') === '1' ? 1 : 0);
      var shouldStart = hashHit || urlParams.get('start') === '1';
      if (shouldStart && urlParams.get('instant') === '1') {
        state.started = true;
        document.body.classList.add('has-started');
        document.getElementById('intro').style.display = 'none';
        world.debugSnap(initialStop);
        state.stop = initialStop;
        state.lastStop = initialStop;
        state.overview = false;
        openCard(initialStop);
      } else if (hashHit) {
        setTimeout(function () { startAt(idx); }, 700);
      } else if (urlParams.get('start') === '1') {
        setTimeout(function () { startAt(1); }, 700);
      }
      if (urlParams.get('reader') === '1') setTimeout(openReader, 240);
    });
  }

  function fallback(err) {
    console.error('Fallback:', err);
    if (el.fallback) el.fallback.hidden = false;
    if (el.fallbackText) el.fallbackText.textContent = T('noWebgl');
    document.body.classList.add('is-ready');
    setTimeout(function () { openReader(); }, 400);
  }

  // ------------------------------------------------------------------
  // Rail
  // ------------------------------------------------------------------
  function buildRail() {
    function railItem(s, i) {
      return '<li class="rail-item" data-stop="' + i + '">' +
        '<button class="rail-link" type="button" data-action="stop" data-stop="' + i + '" style="--floor:' + esc(s.accent) + '" aria-label="' + esc(T(s.id)) + '">' +
        '<span class="rail-dot" aria-hidden="true"></span>' +
        '<span class="rail-name">' + esc(T(s.id)) + '</span>' +
        '<span class="rail-no">' + esc(s.no) + '</span>' +
        '</button></li>';
    }
    // 00 個人簡介 sits apart from the six floors, behind a hairline.
    el.railList.innerHTML = railItem(CV.sections[0], 0) +
      '<li class="rail-sep" aria-hidden="true"></li>' +
      CV.sections.slice(1).map(function (s, k) { return railItem(s, k + 1); }).join('');
    el.railList.querySelectorAll('[data-action="stop"]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var i = Number(btn.dataset.stop);
        if (!state.started) { startAt(i); return; }
        goTo(i);
      });
    });
  }

  // ------------------------------------------------------------------
  // Language + static labels
  // ------------------------------------------------------------------
  function applyLanguage() {
    var lang = state.lang;
    document.documentElement.lang = lang === 'zh' ? 'zh-Hant' : 'en';
    document.documentElement.dataset.lang = lang;
    document.title = lang === 'zh' ? '王翰芝 · 3D 個人簡歷 | Wang Hanzhi' : 'Wang Hanzhi · 3D Curriculum Vitae';

    $('brandName').textContent = lang === 'zh' ? CV.meta.nameZh : CV.meta.nameEn;
    $('brandSub').textContent = T('brandSub');
    $('langGlyph').textContent = lang === 'zh' ? 'EN' : '中';
    $('readingLabel').textContent = T('reading');
    var introLabel = $('introLabel');
    if (introLabel) introLabel.textContent = T('intro');
    $('railCaption').textContent = T('hintIndex');

    $('introCn').textContent = CV.meta.nameZh;
    $('introEn').textContent = CV.meta.nameEn;
    $('introRole').textContent = lang === 'zh' ? CV.meta.roleZh : CV.meta.roleEn;
    $('introCopy').textContent = langData('profile').lead;
    $('startLabel').textContent = T('start');
    $('readCvLabel').textContent = T('readCv');
    $('soundLabel').textContent = T('ambience');
    $('introHint').textContent = T('drag') + ' · ' + T('drive');
    $('introStatus').textContent = lang === 'zh' ? '3D 小鎮 · 可交互' : '3D town · interactive';

    var downloadBtn = $('downloadBtn');
    if (downloadBtn) {
      downloadBtn.setAttribute('href', lang === 'zh' ? 'assets/cv/Wang-Hanzhi-CV-zh.pdf' : 'assets/cv/Wang-Hanzhi-CV-en.pdf');
      downloadBtn.setAttribute('aria-label', T('download'));
      downloadBtn.setAttribute('title', T('download'));
    }
    $('downloadLabel').textContent = T('download');

    $('prevLabel').textContent = T('prev');
    $('nextLabel').textContent = T('next');
    $('cardCount').textContent = sectionAt(state.stop).no + ' / ' + lastNo();
    $('dockHint').textContent = T('drive');
    $('hoverName').textContent = T('openCard');
    $('readerTitle').textContent = T('resumeTitle');
    $('readerSub').textContent = T('resumeSub');
    $('printLabel').textContent = T('print');
    $('back3dLabel').textContent = T('back3d');
    $('loaderTitle').textContent = T('loading');
    $('loaderSub').textContent = T('loadingSub');
    $('fallbackText').textContent = T('noWebgl');

    updateAria();
    updateChrome(state.stop);
    if (state.cardOpen) renderCard(state.stop);
    if (state.deckOpen) {
      buildDeck();
      var firstDeckRow = el.deckList.querySelector('.deck-row');
      if (firstDeckRow) firstDeckRow.focus({ preventScroll: true });
    }
    if (state.reading) renderReader();
  }

  function updateAria() {
    var themeBtn = document.querySelector('[data-action="theme"]');
    var soundBtn = document.querySelector('[data-action="sound"]');
    var langBtn = document.querySelector('[data-action="lang"]');
    if (themeBtn) {
      themeBtn.setAttribute('aria-label', T('theme'));
      themeBtn.setAttribute('title', T('theme'));
    }
    if (soundBtn) {
      var s = state.sound ? T('soundOff') : T('soundOn');
      soundBtn.setAttribute('aria-label', s);
      soundBtn.setAttribute('title', s);
    }
    if (langBtn) {
      langBtn.setAttribute('aria-label', T('lang'));
      langBtn.setAttribute('title', T('lang'));
    }
    var readingBtn = document.querySelector('[data-action="reading"]');
    if (readingBtn) readingBtn.setAttribute('aria-label', T('reading'));
    var introBtn = document.querySelector('[data-action="intro"]');
    if (introBtn) {
      introBtn.setAttribute('aria-label', T('backIntro'));
      introBtn.setAttribute('title', T('backIntro'));
    }
    // Mobile hides these labels, so the buttons need their own accessible name.
    var printBtn = document.querySelector('[data-action="print"]');
    if (printBtn) printBtn.setAttribute('aria-label', T('print'));
    var backBtn = document.querySelector('[data-action="closeReader"]');
    if (backBtn) backBtn.setAttribute('aria-label', T('back3d'));
    if (el.deckBtn) el.deckBtn.setAttribute('aria-label', T('deck'));
    if (el.deck) el.deck.setAttribute('aria-label', T('deck'));
    var deckHead = $('deckHead');
    if (deckHead) deckHead.textContent = T('deck');
    if (el.lightbox) el.lightbox.setAttribute('aria-label', el.lightbox.classList.contains('is-image') ? T('lightboxImage') : T('lightboxVideo'));
    if (el.lightboxClose) el.lightboxClose.setAttribute('aria-label', T('closeLightbox'));
  }

  // ------------------------------------------------------------------
  // Navigation
  // ------------------------------------------------------------------
  function startAt(stop) {
    if (state.started) { goTo(stop); return; }
    state.started = true;
    state.direction = 1;
    document.body.classList.add('has-started');
    goTo(stop == null ? 0 : stop);
  }

  function enterTour() {
    if (state.started) return;
    if (!world || !world.enter) { startAt(0); return; }
    state.started = true;
    state.direction = 1;
    state.overview = false;
    state.traveling = true;
    state.target = 0;
    document.body.classList.add('has-started');
    updateChrome(0);
    world.enter().then(function () {
      if (!state.started) return;
      state.traveling = false;
      state.target = -1;
      state.stop = 0;
      state.lastStop = 0;
      state.overview = false;
      updateChrome(0);
      setTimeout(function () { if (state.started) openCard(0); }, state.reduced ? 80 : 280);
    });
  }

  function returnToIntro() {
    if (!state.started) return;
    navToken++;
    if (state.reading) closeReader();
    if (el.lightbox && el.lightbox.classList.contains('is-open')) closeLightbox();
    if (state.deckOpen) closeDeck();
    closeCard(true);
    state.started = false;
    state.cardOpen = false;
    state.traveling = false;
    state.target = -1;
    state.stop = 0;
    state.lastStop = 0;
    state.overview = true;
    state.direction = 1;
    document.body.classList.remove('has-started', 'card-open', 'is-driving', 'is-traveling');
    if (el.intro) {
      el.intro.style.display = '';
      el.intro.classList.add('is-visible');
    }
    updateDriveDash({ driving: false });
    if (world && world.resetToIntro) world.resetToIntro();
    try {
      history.replaceState(null, '', location.pathname + location.search);
    } catch (e) { /* file:// may forbid */ }
    window.scrollTo(0, 0);
  }

  async function goTo(i, opts) {
    opts = opts || {};
    i = Math.max(0, Math.min(CV.sections.length - 1, i));
    if (!state.started) { startAt(i); return; }
    // No hard block while travelling: a second call re-routes the car. The old
    // await falls through on its own because its navToken no longer matches.
    var fromStop = state.traveling && state.target >= 0 ? state.target : state.stop;
    if (i > fromStop) state.direction = 1;
    else if (i < fromStop) state.direction = -1;
    state.target = i;
    state.traveling = true;
    state.overview = false;
    var token = ++navToken;
    setTravelUI(true, i);
    // The card stays readable during the drive: setTravelUI() marks it
    // .is-traveling, the 2px line tracks --travel, and openCard(i) below
    // swaps in the destination content as soon as the camera lands.
    await world.goToStop(i);
    if (token !== navToken) return;
    state.traveling = false;
    state.target = -1;
    stopTravelProgress();
    state.stop = i;
    state.lastStop = i;
    state.overview = false;
    updateChrome(i);
    setTravelUI(false, i);
    if (opts.skipCard) return;
    openCard(i);
  }

  // The line is driven from updateDriveDash(), i.e. from the world's onDrive
  // callback with the same d.progress the gauge uses. A separate rAF read of
  // world.getTravelProgress() could race the camera/travel creation and stay
  // at 0 for the whole drive.
  function stopTravelProgress() {
    if (el.card) el.card.style.setProperty('--travel', '0');
  }

  function stepFrom() {
    return state.traveling && state.target >= 0 ? state.target : state.stop;
  }
  // Absolute navigation: left/down = -1, right/up = +1, independent of the
  // current travel direction. The world turns the car around in place when the
  // requested floor is behind it.
  function stepFloor(delta) {
    if (state.reading) return;
    var base = stepFrom();
    var last = CV.sections.length - 1;
    if (delta < 0 && base <= 0) {
      state.direction = -1;
      updateChrome(state.stop);
      exitTour();
      return;
    }
    // At the top, pressing up is intentionally a no-op and must not change
    // the direction (so the labels/disabled state stay put).
    if (delta > 0 && base >= last) return;
    state.direction = delta > 0 ? 1 : -1;
    // Swap the footer labels/disabled state immediately on the press; goTo
    // will call updateChrome again at the destination.
    updateChrome(state.stop);
    goTo(base + delta);
  }
  function next() { stepFloor(1); }
  function prev() { stepFloor(-1); }

  function exitTour() {
    if (!state.started) return;
    // Leaving from 00 is allowed even mid-drive: bump the token so the old
    // goTo cannot resurrect itself, and let the exit animation take over.
    navToken++;
    state.traveling = true;
    state.target = 0;
    closeCard(true);
    if (!world || !world.exitToIntro) { returnToIntro(); return; }
    world.exitToIntro().then(function () {
      if (!state.started) return;
      state.traveling = false;
      state.target = -1;
      returnToIntro();
    });
  }

  function setTravelUI(traveling, target) {
    document.body.classList.toggle('is-traveling', !!traveling);
    if (el.card) el.card.classList.toggle('is-traveling', !!traveling);
    if (traveling) {
      var s = sectionAt(target);
      el.dockNo.textContent = s.no;
      el.dockName.textContent = T(s.id);
      if (el.dock) el.dock.style.setProperty('--floor', s.accent);
      el.dockHint.textContent = state.lang === 'zh' ? '前往 ' + s.no + ' · ' + T(s.id) : 'Driving to ' + s.no + ' · ' + T(s.id);
      el.dockHint.style.opacity = '1';
    } else {
      el.dockHint.textContent = T('drive');
      el.dockHint.style.opacity = '';
    }
  }

  function updateDriveDash(d) {
    if (!el.driveDash) return;
    var driving = !!(d && d.driving);
    document.body.classList.toggle('is-driving', driving);
    el.driveDash.setAttribute('aria-hidden', driving ? 'false' : 'true');
    if (!driving) return;
    var s = sectionAt(d.toStop);
    // The card's 2px line is written here, on the same frame as the gauge, so
    // it starts moving with the first driven frame instead of waiting for the
    // travel object.
    if (el.card) {
      el.card.style.setProperty('--travel', String(Math.max(0, Math.min(1, Number(d.progress) || 0))));
    }
    var speed = Math.max(0, Math.min(60, Number(d.speed) || 0));
    var speedText = String(Math.round(speed));
    if (speedText.length < 2) speedText = '0' + speedText;
    el.dashSpeed.textContent = speedText;
    // Draw the needle as an endpoint on the 28px arc radius instead of
    // rotating the line: the rotation transform was landing outside the
    // 64×44 gauge and drawing a red bar across the floor text.
    var needleRad = ((-90 + speed / 60 * 180) * Math.PI) / 180;
    el.dashNeedle.setAttribute('x2', (32 + Math.sin(needleRad) * 28).toFixed(2));
    el.dashNeedle.setAttribute('y2', (33 - Math.cos(needleRad) * 28).toFixed(2));
    el.dashArc.style.strokeDashoffset = String(100 - speed / 60 * 100);
    el.dashDest.textContent = d.exit
      ? T('exiting')
      : (d.turning ? T('uturn') + ' · ' + T(s.id)
        : (d.entry ? T('entering') : T('toStop') + ' ' + s.no + ' · ' + T(s.id)));
    el.dashProgress.style.width = (Math.max(0, Math.min(1, d.progress || 0)) * 100).toFixed(1) + '%';
    el.dashMeta.textContent = T('floorLabel') + ' ' + s.no + ' / ' + lastNo();
    el.dashPrev.disabled = !!d.entry || !!d.turning || !!d.exit;
    el.dashNext.disabled = !!d.entry || !!d.turning || !!d.exit;
    el.dashPrev.setAttribute('aria-label', T('floorDown'));
    el.dashNext.setAttribute('aria-label', T('floorUp'));
  }

  function updateChrome(i) {
    var s = sectionAt(i);
    el.dockNo.textContent = s.no;
    el.dockName.textContent = T(s.id);
    if (el.dock) el.dock.style.setProperty('--floor', s.accent);
    el.dockFill.style.width = (i / (CV.sections.length - 1) * 100) + '%';
    el.railProgress.style.width = (i / (CV.sections.length - 1) * 100) + '%';
    el.railList.querySelectorAll('.rail-item').forEach(function (li, idx) {
      li.classList.toggle('is-active', idx === i);
      var link = li.querySelector('.rail-link');
      if (link) link.setAttribute('aria-current', idx === i ? 'true' : 'false');
      var name = li.querySelector('.rail-name');
      if (name) name.textContent = T(sectionAt(idx).id);
    });
    el.cardCount.textContent = s.no + ' / ' + lastNo();
    // Footer positions never move; only their labels swap with the direction.
    var last = CV.sections.length - 1;
    var goingDown = state.direction < 0;
    var leftText = goingDown ? T('next') : T('prev');
    var rightText = goingDown ? T('prev') : T('next');
    // At 00 the left button always leaves the town, whatever the last
    // direction was; the right stays the "next" (up to 01).
    if (i === 0) leftText = T('exiting');
    if (el.prevLabel) el.prevLabel.textContent = leftText;
    if (el.nextLabel) el.nextLabel.textContent = rightText;
    if (el.cardFootPrev) el.cardFootPrev.setAttribute('aria-label', leftText);
    if (el.cardFootNext) {
      el.cardFootNext.setAttribute('aria-label', rightText);
      el.cardFootNext.disabled = i === last && state.direction > 0;
    }
    if (el.dockPrev) el.dockPrev.setAttribute('aria-label', leftText);
    if (el.dockNext) el.dockNext.setAttribute('aria-label', rightText);
    if (state.started && window.history && history.replaceState) {
      try { history.replaceState(null, '', '#' + s.id); } catch (e) { /* file:// opaque origin */ }
    }
  }

  function toggleOverview() {
    if (state.traveling) return;
    if (!state.started) { startAt(0); return; }
    if (state.reading) return;
    if (state.overview) {
      state.overview = false;
      closeCard(true);
      world.focusCurrent();
      openCard(state.stop);
    } else {
      state.overview = true;
      closeCard();
      world.goOverview();
    }
  }

  // ------------------------------------------------------------------
  // Card
  // ------------------------------------------------------------------
  function openCard(i) {
    if (!state.started) return;
    i = Math.max(0, Math.min(CV.sections.length - 1, i));
    state.stop = i;
    state.cardOpen = true;
    lastFocused = document.activeElement;
    if (lastFocused && lastFocused.closest && lastFocused.closest('.intro')) {
      lastFocused = document.querySelector('.brand');
    }
    renderCard(i);
    el.card.classList.add('is-open');
    el.card.setAttribute('aria-hidden', 'false');
    document.body.classList.add('card-open');
    el.cardBody.scrollTop = 0;
    updateScrollFade();
    window.requestAnimationFrame(updateScrollFade);
    updateChrome(i);
    setTimeout(function () {
      if (state.cardOpen) el.card.focus({ preventScroll: true });
    }, state.reduced ? 20 : 380);
  }

  function closeCard(silent) {
    if (!state.cardOpen) return;
    state.cardOpen = false;
    el.card.classList.remove('is-open');
    el.card.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('card-open');
    if (!silent && lastFocused && lastFocused.focus) {
      try { lastFocused.focus({ preventScroll: true }); } catch (e) { /* noop */ }
    }
  }

  // Bottom fade on the card scroller: shown until the reader reaches the end.
  function updateScrollFade() {
    var body = el.cardBody;
    if (!body) return;
    var atEnd = body.scrollHeight - body.scrollTop - body.clientHeight <= 4;
    body.classList.toggle('is-at-end', atEnd);
  }

  // ------------------------------------------------------------------
  // Floor directory sheet (≤980, where the rail is hidden)
  // ------------------------------------------------------------------
  function buildDeck() {
    if (!el.deckList) return;
    el.deckList.innerHTML = CV.sections.map(function (s, i) {
      var active = i === state.stop;
      return '<li><button class="deck-row' + (active ? ' is-active' : '') + '" type="button" data-action="deckStop" data-stop="' + i + '" style="--floor:' + esc(s.accent) + '"' +
        (active ? ' aria-current="true"' : '') + '>' +
        '<span class="deck-dot" aria-hidden="true"></span>' +
        '<span class="deck-no">' + esc(s.no) + '</span>' +
        '<span class="deck-name">' + esc(T(s.id)) + '</span>' +
      '</button></li>';
    }).join('');
  }

  function openDeck() {
    if (!el.deck || state.reading) return;
    state.deckOpen = true;
    deckReturn = document.activeElement;
    buildDeck();
    el.deck.classList.add('is-open');
    el.deck.setAttribute('aria-hidden', 'false');
    document.body.classList.add('deck-open');
    if (el.deckBtn) el.deckBtn.setAttribute('aria-expanded', 'true');
    var first = el.deckList.querySelector('.deck-row');
    if (first) first.focus({ preventScroll: true });
  }

  function closeDeck() {
    if (!state.deckOpen) return;
    state.deckOpen = false;
    el.deck.classList.remove('is-open');
    el.deck.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('deck-open');
    if (el.deckBtn) el.deckBtn.setAttribute('aria-expanded', 'false');
    if (deckReturn && deckReturn.focus) {
      try { deckReturn.focus({ preventScroll: true }); } catch (e) { /* noop */ }
    }
  }

  function renderCard(i) {
    var s = sectionAt(i);
    var d = langData(s.id);
    if (!d) return;
    el.cardNo.textContent = s.no;
    el.cardKicker.textContent = T(s.id);
    if (el.card) el.card.style.setProperty('--floor', s.accent);
    el.cardCount.textContent = s.no + ' / ' + lastNo();
    el.cardBody.innerHTML = cardMarkup(s, d);
    bindCardContent();
    updateScrollFade();
  }

  function cardHeader(d, titleClass) {
    return '<div class="card-title-block">' +
      '<h2 class="card-title' + (titleClass ? ' ' + titleClass : '') + '" id="cardTitle">' + esc(d.title) + '</h2>' +
      (d.lead ? '<p class="card-lead">' + esc(d.lead) + '</p>' : '') +
      '</div>';
  }

  function cardMarkup(s, d) {
    if (s.id === 'profile') return profileMarkup(d);
    if (s.id === 'education') return cardHeader(d) + mapMarkup(d) + educationMarkup(d);
    if (s.id === 'work') return cardHeader(d) + workMarkup(d);
    if (s.id === 'projects') return cardHeader(d) + projectsMarkup(d);
    if (s.id === 'portfolio') return cardHeader(d, 'card-title--portfolio') + portfolioMarkup(d);
    if (s.id === 'awards') return cardHeader(d) + awardsMarkup(d);
    if (s.id === 'contact') return contactMarkup(d);
    return cardHeader(d);
  }

  function profileMarkup(d) {
    var meta = CV.meta;
    return '<div class="profile-grid">' +
        '<div class="portrait">' +
          '<img src="assets/img/portrait.jpg" alt="' + esc(state.lang === 'zh' ? '王翰芝的證件照' : 'Portrait photo of Wang Hanzhi') + '">' +
          '<span class="portrait-stamp" aria-hidden="true">CV</span>' +
        '</div>' +
        '<div>' +
          '<h2 class="profile-name" id="cardTitle">' + esc(meta.nameZh) + '</h2>' +
          '<p class="profile-en">' + esc(meta.nameEn) + '</p>' +
          '<p class="profile-role">' + esc(state.lang === 'zh' ? meta.roleZh : meta.roleEn) + '</p>' +
        '</div>' +
      '</div>' +
      '<p class="card-lead">' + esc(d.lead) + '</p>' +
      '<div class="profile-facts">' +
        d.facts.map(function (f) {
          return '<div class="fact-row"><span class="fact-k">' + esc(f.k) + '</span><span class="fact-v">' + esc(f.v) + '</span></div>';
        }).join('') +
      '</div>' +
      (d.skills && d.skills.length
        ? '<div class="profile-facts profile-skills" style="margin-top:8px">' + d.skills.map(function (s) {
            return '<div class="fact-row"><span class="fact-k">' + esc(s.k) + '</span><span class="fact-v">' + esc(s.v) + '</span></div>';
          }).join('') + '</div>'
        : '') +
      '<div class="tag-row">' + d.tags.map(function (x) { return '<span class="tag">' + esc(x) + '</span>'; }).join('') + '</div>' +
      '<div class="profile-contact">' +
        '<a href="mailto:' + esc(meta.email) + '">' + icon('mail') + esc(meta.email) + '</a>' +
        '<a href="tel:' + esc(meta.phone.replace(/\s/g, '')) + '">' + icon('phone') + esc(meta.phone) + '</a>' +
        (meta.phone2 ? '<a href="tel:' + esc(meta.phone2.replace(/\s/g, '')) + '">' + icon('phone') + esc(meta.phone2) + '</a>' : '') +
      '</div>' +
      '<div class="profile-actions">' +
        '<a class="mini-btn" href="assets/cv/Wang-Hanzhi-CV-zh.pdf" download>' + icon('download') + (state.lang === 'zh' ? '中文 CV' : 'Chinese CV') + '</a>' +
        '<a class="mini-btn" href="assets/cv/Wang-Hanzhi-CV-en.pdf" download>' + icon('download') + 'English CV</a>' +
      '</div>';
  }

  // The map artwork is 3:2 but the frame is 2.2:1 with object-fit: cover and
  // object-position 50% 42%; pins must go through the same crop or they drift
  // off their cities (Hong Kong especially). Keep these in sync with style.css.
  var MAP_ART_ASPECT = 1.5;
  var MAP_FRAME_ASPECT = 2.2;
  var MAP_POS_Y = 0.42;
  function mapPoint(lon, lat) {
    var crop = 1 - MAP_ART_ASPECT / MAP_FRAME_ASPECT;
    var visible = 1 - crop;
    var y = (52 - lat) / 44;
    return {
      x: (lon - 90) / 65 * 100,
      y: (y - crop * MAP_POS_Y) / visible * 100
    };
  }

  function mapMarkup(d) {
    var route = CV.educationRoute || [];
    var lang = state.lang;
    var city = function (r) { return lang === 'zh' ? r.cityZh : r.cityEn; };
    var routeLabel = route.map(city).join(' → ');
    return '<div class="edu-map" data-edu-map>' +
      '<div class="edu-map-head">' +
        '<span class="edu-map-kicker">' + esc(T('mapRoute')) + '</span>' +
        '<span class="edu-map-route">' + esc(routeLabel) + '</span>' +
      '</div>' +
      '<div class="edu-map-canvas">' +
        '<img class="edu-map-img-day" src="assets/img/east-asia-map.svg" alt="' + esc(lang === 'zh' ? '東亞地圖：成都、韓國大邱、香港三所學校的位置' : 'East Asia map with the three campuses in Chengdu, Daegu and Hong Kong') + '">' +
        '<img class="edu-map-img-night" src="assets/img/east-asia-map-night.svg" alt="" aria-hidden="true">' +
        route.map(function (r, i) {
          var p = mapPoint(r.lon, r.lat);
          var it = d.items[r.idx];
          return '<button class="edu-map-pin" type="button" data-map-pin="' + i + '" data-pos="' + i + '" ' +
            'style="--x:' + p.x.toFixed(2) + '%;--y:' + p.y.toFixed(2) + '%;--pin:' + r.color + '" ' +
            'aria-label="' + esc(city(r) + ' · ' + it.school) + '" aria-controls="edu-map-pop" aria-expanded="false">' +
            '<span>' + esc(r.no) + '</span>' +
          '</button>';
        }).join('') +
        '<div class="edu-map-pop" id="edu-map-pop" role="region" aria-live="polite" hidden></div>' +
        '<span class="edu-map-hint">' + esc(T('mapHint')) + '</span>' +
      '</div>' +
    '</div>';
  }

  function educationMarkup(d) {
    return '<div class="timeline">' + d.items.map(function (it) {
      return '<article class="entry">' +
        '<p class="entry-period">' + esc(it.period) + '</p>' +
        '<div class="entry-head"><h3 class="entry-title">' + esc(it.school) + '</h3><span class="entry-place">' + esc(it.place) + '</span></div>' +
        '<p class="entry-sub">' + esc(it.degree) + '</p>' +
        '<p class="entry-courses"><b>' + esc(T('courses')) + '</b>' + esc(it.courses) + '</p>' +
      '</article>';
    }).join('') + '</div>';
  }

  function workMarkup(d) {
    return '<div class="timeline">' + d.items.map(function (it) {
      return '<article class="entry">' +
        '<p class="entry-period">' + esc(it.period) + '</p>' +
        '<div class="entry-head"><h3 class="entry-title">' + esc(it.org) + '</h3><span class="entry-place">' + esc(it.place) + '</span></div>' +
        '<p class="entry-sub">' + esc(it.role) + '</p>' +
        '<ul class="bullets">' + it.bullets.map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('') + '</ul>' +
      '</article>';
    }).join('') + '</div>';
  }

  function projectsMarkup(d) {
    return '<div class="timeline">' + d.items.map(function (it) {
      var media = '';
      if (it.media && it.media.length) {
        media = '<div class="media-block">' +
          '<p class="media-label">' + esc(T('related')) + '</p>' +
          '<div class="media-grid">' + it.media.map(function (m) {
            return '<button class="media-tile" type="button" data-video="' + esc(m.src) + '" data-poster="' + esc(m.poster) + '" data-label="' + esc(m.label) + '" aria-label="' + esc(T('play') + ' ' + m.label) + '">' +
              '<img src="' + esc(m.poster) + '" alt="">' +
              '<span class="media-play">' + icon('play') + '</span>' +
              '<span class="media-cap">' + esc(m.label) + '</span>' +
            '</button>';
          }).join('') + '</div>' +
          '<p class="media-note">' + esc(T('relatedNote')) + '</p>' +
        '</div>';
      }
      return '<article class="entry">' +
        '<p class="entry-period">' + esc(it.period) + '</p>' +
        '<div class="entry-head"><h3 class="entry-title">' + esc(it.title) + '</h3><span class="entry-place">' + esc(it.place) + '</span></div>' +
        '<p class="entry-sub">' + esc(it.role) + '</p>' +
        '<ul class="bullets">' + it.bullets.map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('') + '</ul>' +
        media +
      '</article>';
    }).join('') + '</div>';
  }

  function portfolioMarkup(d) {
    var f = d.featured || null;
    var game = '';
    if (f) {
      var tr = f.trailer || {};
      game = '<section class="game-feature" aria-labelledby="gameTitle">' +
        '<div class="game-heading">' +
          '<h3 class="game-title" id="gameTitle">' + esc(f.title) + '</h3>' +
          (f.titleAlt ? '<p class="game-title-alt">' + esc(f.titleAlt) + '</p>' : '') +
        '</div>' +
        '<p class="game-lead">' + esc(f.lead) + '</p>' +
        (f.meta && f.meta.length
          ? '<dl class="game-meta">' + f.meta.map(function (m) {
              return '<div class="game-meta-item"><dt>' + esc(m.k) + '</dt><dd>' + esc(m.v) + '</dd></div>';
            }).join('') + '</dl>'
          : '') +
        (tr.src
          ? '<button class="game-trailer" type="button" data-video="' + esc(tr.src) + '" data-poster="' + esc(tr.poster) + '" data-label="' + esc(tr.label) + '" aria-label="' + esc(tr.aria || (T('play') + ' ' + tr.label)) + '">' +
              '<img class="game-trailer-poster" src="' + esc(tr.poster) + '" alt="">' +
              '<span class="game-trailer-shade" aria-hidden="true"></span>' +
              '<span class="game-trailer-play">' + icon('play') + '</span>' +
              '<span class="game-trailer-info">' +
                '<span class="game-trailer-kicker">' + esc(tr.kicker) + '</span>' +
                '<span class="game-trailer-title">' + esc(tr.title) + '</span>' +
              '</span>' +
              (tr.duration ? '<span class="game-trailer-duration">' + esc(tr.duration) + '</span>' : '') +
            '</button>' +
            (tr.note ? '<p class="game-trailer-note">' + esc(tr.note) + '</p>' : '')
          : '') +
        (f.work && f.work.length
          ? '<div class="game-work-block">' +
              '<p class="game-work-label">' + esc(f.workLabel) + '</p>' +
              '<ul class="game-work">' + f.work.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('') + '</ul>' +
            '</div>'
          : '') +
      '</section>';
    }
    var gallery = '';
    if (f && f.gallery && f.gallery.length) {
      gallery = '<div class="game-gallery">' +
        '<p class="game-gallery-label">' + esc(f.galleryLabel || '') + '</p>' +
        f.gallery.map(function (g) {
          return '<figure class="game-shot">' +
            '<button class="game-shot-btn" type="button" data-image="' + esc(g.src) + '" data-alt="' + esc(g.alt) + '" data-label="' + esc(g.title) + '" aria-label="' + esc(g.zoom || (T('zoom') + ' ' + g.title)) + '">' +
              '<img src="' + esc(g.src) + '" alt="' + esc(g.alt) + '"' + (g.width && g.height ? ' width="' + esc(g.width) + '" height="' + esc(g.height) + '"' : '') + ' loading="lazy" decoding="async">' +
              '<span class="game-shot-zoom" aria-hidden="true">' + icon('zoom') + '<span>' + esc(T('zoom')) + '</span></span>' +
            '</button>' +
            '<figcaption class="game-shot-cap">' +
              '<strong class="game-shot-title">' + esc(g.title) + '</strong>' +
              '<span class="game-shot-desc">' + esc(g.desc) + '</span>' +
            '</figcaption>' +
          '</figure>';
        }).join('') +
      '</div>' +
      (f.galleryNote ? '<p class="game-gallery-note">' + esc(f.galleryNote) + '</p>' : '');
    }
    var arduinoHead = d.arduinoTitle
      ? '<div class="portfolio-subhead">' +
          '<h3 class="portfolio-sub-title">' + esc(d.arduinoTitle) + '</h3>' +
          (d.arduinoLead ? '<p class="portfolio-sub-lead">' + esc(d.arduinoLead) + '</p>' : '') +
        '</div>'
      : '';
    return game + gallery + arduinoHead + '<div class="portfolio-grid">' + d.items.map(function (it) {
      return '<button class="portfolio-card" type="button" data-video="' + esc(it.src) + '" data-poster="' + esc(it.poster) + '" data-label="' + esc(it.label) + '" aria-label="' + esc(T('play') + ' ' + it.title) + '">' +
        '<span class="portfolio-poster">' +
          '<img src="' + esc(it.poster) + '" alt="">' +
          '<span class="portfolio-play">' + icon('play') + '</span>' +
          '<span class="portfolio-no">' + esc(it.no) + '</span>' +
        '</span>' +
        '<span class="portfolio-body">' +
          '<span class="portfolio-kind">' + esc(it.kind) + '</span>' +
          '<strong class="portfolio-title">' + esc(it.title) + '</strong>' +
          '<span class="portfolio-desc">' + esc(it.desc) + '</span>' +
        '</span>' +
      '</button>';
    }).join('') + '</div>' +
    '<p class="portfolio-hint">' + esc(T('portfolioHint')) + '</p>' +
    '<p class="portfolio-note">' + esc(d.note) + '</p>';
  }

  function awardsMarkup(d) {
    return '<div class="award-block">' +
        '<span class="award-icon">' + icon('award') + '</span>' +
        '<div><p class="award-title">' + esc(d.awardTitle) + '</p><p class="award-meta">' + esc(d.awardMeta) + '</p></div>' +
      '</div>' +
      (d.groups && d.groups.length ? '<div class="group-list">' + d.groups.map(function (g) {
        return '<div class="group"><p class="group-k">' + esc(g.k) + '</p><div class="group-tags">' +
          g.v.map(function (v) { return '<span class="group-tag">' + esc(v) + '</span>'; }).join('') +
        '</div></div>';
      }).join('') + '</div>' : '');
  }

  function contactMarkup(d) {
    var meta = CV.meta;
    return '<div class="contact-card">' +
      '<h2 class="contact-title" id="cardTitle">' + esc(d.title) + '</h2>' +
      '<p class="contact-note">' + esc(d.lead) + '</p>' +
      '<div class="contact-rows">' + d.rows.map(function (r) {
        return '<div class="contact-row">' +
          '<span class="contact-ico">' + icon(r.icon) + '</span>' +
          '<div class="contact-meta"><p class="contact-k">' + esc(r.k) + '</p><p class="contact-v">' + esc(r.v) + '</p></div>' +
          (r.copy ? '<button class="copy-btn" type="button" data-copy="' + esc(r.v) + '">' + esc(T('copy')) + '</button>' : '') +
        '</div>';
      }).join('') + '</div>' +
      '<a class="contact-cta" href="mailto:' + esc(meta.email) + '">' + icon('mail') + esc(d.cta) + '</a>' +
      '<div class="cv-links">' +
        '<a class="cv-link" href="assets/cv/Wang-Hanzhi-CV-zh.pdf" download>' + icon('download') + (state.lang === 'zh' ? '中文 CV' : 'Chinese CV') + '</a>' +
        '<a class="cv-link" href="assets/cv/Wang-Hanzhi-CV-en.pdf" download>' + icon('download') + 'English CV</a>' +
      '</div>' +
    '</div>';
  }

  function bindCardContent() {
    el.cardBody.querySelectorAll('[data-copy]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        copyText(btn.dataset.copy).then(function () {
          btn.textContent = T('copied');
          btn.classList.add('is-copied');
          showToast(T('copied'));
          setTimeout(function () { btn.textContent = T('copy'); btn.classList.remove('is-copied'); }, 1800);
        });
      });
    });
    el.cardBody.querySelectorAll('[data-video]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openLightbox(btn.dataset.video, btn.dataset.label, btn.dataset.poster);
      });
    });
    el.cardBody.querySelectorAll('[data-image]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openImageLightbox(btn.dataset.image, btn.dataset.alt, btn.dataset.label);
      });
    });

    var map = el.cardBody.querySelector('[data-edu-map]');
    if (map) bindMap(map);
  }

  function bindMap(map) {
    var pop = map.querySelector('.edu-map-pop');
    var active = null;
    function closeMap() {
      if (pop.hidden) return;
      pop.hidden = true;
      map.classList.remove('has-pop');
      map.querySelectorAll('[data-map-pin]').forEach(function (b) {
        b.classList.remove('is-active');
        if (b.getAttribute('aria-expanded') != null) b.setAttribute('aria-expanded', 'false');
      });
      if (active && active.focus) {
        try { active.focus({ preventScroll: true }); } catch (e) { /* noop */ }
      }
      active = null;
    }
    function openMap(i, trigger) {
      var route = CV.educationRoute || [];
      var r = route[i];
      if (!r) return;
      var edu = langData('education');
      var it = edu.items[r.idx];
      var lang = state.lang;
      var city = lang === 'zh' ? r.cityZh : r.cityEn;
      pop.innerHTML = '<button class="edu-map-pop-close" type="button" data-map-close aria-label="' + esc(T('mapClose')) + '">' + icon('close') + '</button>' +
        '<p class="edu-map-pop-kicker"><span class="edu-map-dot" style="--pin:' + r.color + '"></span><span>' + esc(r.no) + '</span><span>' + esc(city) + '</span></p>' +
        '<p class="edu-map-pop-school">' + esc(it.school) + '</p>' +
        '<p class="edu-map-pop-degree">' + esc(it.degree) + '</p>' +
        '<p class="edu-map-pop-period">' + esc(it.period) + '</p>';
      pop.dataset.pos = String(i);
      pop.hidden = false;
      map.classList.add('has-pop');
      map.querySelectorAll('[data-map-pin]').forEach(function (b) {
        var on = b.dataset.mapPin === String(i);
        b.classList.toggle('is-active', on);
        if (b.getAttribute('aria-expanded') != null) b.setAttribute('aria-expanded', on ? 'true' : 'false');
      });
      active = trigger || map.querySelector('[data-map-pin="' + i + '"]');
    }
    map.querySelectorAll('[data-map-pin]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        openMap(Number(btn.dataset.mapPin), btn);
      });
    });
    map.addEventListener('click', function (e) {
      if (e.target.closest('[data-map-close]')) {
        e.preventDefault();
        closeMap();
        return;
      }
      var canvas = e.target.closest('.edu-map-canvas');
      if (canvas && (e.target.tagName === 'IMG' || e.target.classList.contains('edu-map-hint'))) {
        closeMap();
      }
    });
    map.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !pop.hidden) {
        e.stopPropagation();
        closeMap();
      }
    });
  }

  // ------------------------------------------------------------------
  // Hover chip
  // ------------------------------------------------------------------
  function showHover(i) {
    if (i > 0 && state.started && !state.cardOpen) {
      var s = sectionAt(i);
      el.hoverNo.textContent = s.no;
      el.hoverName.textContent = T(s.id);
      el.hoverChip.classList.add('is-on');
    } else {
      el.hoverChip.classList.remove('is-on');
    }
  }

  // ------------------------------------------------------------------
  // Reader
  // ------------------------------------------------------------------
  function renderReader() {
    var lang = state.lang;
    var meta = CV.meta;
    var prof = langData('profile');
    var edu = langData('education');
    var work = langData('work');
    var proj = langData('projects');
    var portfolio = langData('portfolio');
    var awards = langData('awards');
    var contact = langData('contact');
    var labels = CV.ui[lang];

    function sectionHead(no, title, en) {
      return '<div class="r-sec-head"><span class="r-sec-no">' + no + '</span><span class="r-sec-title">' + esc(title) + '</span><span class="r-sec-en">' + esc(en) + '</span></div>';
    }

    var main = '';
    main += '<section class="r-section">' + sectionHead('01', labels.education, 'Education') +
      edu.items.map(function (it) {
        return '<div class="r-entry"><p class="r-period">' + esc(it.period) + '</p>' +
          '<div class="r-org"><h3>' + esc(it.school) + '</h3><span>' + esc(it.place) + '</span></div>' +
          '<p class="r-sub">' + esc(it.degree) + '</p>' +
          '<p class="r-courses">' + esc(it.courses) + '</p></div>';
      }).join('') + '</section>';

    main += '<section class="r-section">' + sectionHead('02', labels.work, 'Experience') +
      work.items.map(function (it) {
        return '<div class="r-entry"><p class="r-period">' + esc(it.period) + '</p>' +
          '<div class="r-org"><h3>' + esc(it.org) + '</h3><span>' + esc(it.place) + '</span></div>' +
          '<p class="r-sub">' + esc(it.role) + '</p>' +
          '<ul class="r-ul">' + it.bullets.map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('') + '</ul></div>';
      }).join('') + '</section>';

    main += '<section class="r-section">' + sectionHead('03', labels.projects, 'Projects') +
      proj.items.map(function (it) {
        return '<div class="r-entry"><p class="r-period">' + esc(it.period) + '</p>' +
          '<div class="r-org"><h3>' + esc(it.title) + '</h3><span>' + esc(it.place) + '</span></div>' +
          '<p class="r-sub">' + esc(it.role) + '</p>' +
          '<ul class="r-ul">' + it.bullets.map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('') + '</ul></div>';
      }).join('') + '</section>';

    var pf = portfolio.featured || null;
    var pfYear = pf && pf.meta && pf.meta[0] ? pf.meta[0].v : '';
    var pfRole = pf && pf.meta && pf.meta[1] ? pf.meta[1].v : '';
    var pfTools = pf && pf.meta && pf.meta[2] ? pf.meta[2].v : '';
    main += '<section class="r-section">' + sectionHead('04', labels.portfolio, 'Portfolio') +
      (pf
        ? '<div class="r-entry r-game-entry">' +
            '<p class="r-period">' + esc(pfYear) + '</p>' +
            '<div class="r-org"><h3>' + esc(pf.title) + '</h3><span>' + esc(pf.titleAlt || '') + '</span></div>' +
            '<p class="r-sub">' + esc([pfRole, pfTools].filter(Boolean).join(' · ')) + '</p>' +
            '<p class="r-courses">' + esc(pf.lead) + '</p>' +
            (pf.work && pf.work.length ? '<ul class="r-ul">' + pf.work.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('') + '</ul>' : '') +
          '</div>'
        : '') +
      (portfolio.arduinoTitle ? '<p class="r-portfolio-group">' + esc(portfolio.arduinoTitle) + '</p>' : '') +
      portfolio.items.map(function (it) {
        return '<div class="r-entry"><p class="r-period">' + esc(it.no) + '</p>' +
          '<div class="r-org"><h3>' + esc(it.title) + '</h3><span>' + esc(it.kind) + '</span></div>' +
          '<p class="r-courses">' + esc(it.desc) + '</p></div>';
      }).join('') +
      '<p class="r-courses">' + esc(portfolio.note) + '</p></section>';

    var side = '';
    side += '<section class="r-section"><div class="r-portrait"><img src="assets/img/portrait.jpg" alt="' + esc(lang === 'zh' ? '王翰芝的證件照' : 'Portrait photo of Wang Hanzhi') + '"></div>' +
      '<p class="r-profile-name">' + esc(meta.nameZh) + '</p>' +
      '<p class="r-profile-en">' + esc(meta.nameEn) + '</p>' +
      '<div class="r-fact"><b>' + (lang === 'zh' ? '現在' : 'Now') + '</b><span>' + esc(prof.facts[0].v) + '</span></div>' +
      '<div class="r-fact"><b>' + (lang === 'zh' ? '此前' : 'Before') + '</b><span>' + esc(prof.facts[1].v) + '</span></div>' +
      '<div class="r-fact"><b>' + (lang === 'zh' ? '可入職' : 'Available') + '</b><span>' + esc(prof.availability) + '</span></div>' +
      '<div class="r-fact"><b>' + (lang === 'zh' ? '語言' : 'Languages') + '</b><span>' + esc(prof.languages) + '</span></div>' +
      '<div class="r-fact"><b>' + (lang === 'zh' ? '郵箱' : 'Email') + '</b><span>' + esc(meta.email) + '</span></div>' +
      '<div class="r-fact"><b>' + (lang === 'zh' ? '電話' : 'Phone') + '</b><span>' + esc(meta.phone) + (meta.phone2 ? '<br>' + esc(meta.phone2) : '') + '</span></div>' +
      '<div class="r-tags">' + prof.tags.map(function (t) { return '<span class="r-tag">' + esc(t) + '</span>'; }).join('') + '</div>' +
      (prof.skills && prof.skills.length ? prof.skills.map(function (s) {
        return '<div class="r-fact"><b>' + esc(s.k) + '</b><span>' + esc(s.v) + '</span></div>';
      }).join('') : '') +
      '</section>';

    side += '<section class="r-section">' + sectionHead('05', labels.awards, 'Awards') +
      '<div class="r-award"><h3>' + esc(awards.awardTitle) + '</h3><span>' + esc(awards.awardMeta) + '</span></div>' +
      (awards.groups && awards.groups.length ? '<div class="r-courses" style="margin-top:10px;">' + awards.groups.map(function (g) {
        return '<b style="font-size:7.5px;letter-spacing:.08em;color:#8c8578;">' + esc(g.k) + '</b><br>' + esc(g.v.join(' · '));
      }).join('<br><br>') + '</div>' : '') + '</section>';

    side += '<section class="r-section">' + sectionHead('06', labels.contact, 'Contact') +
      '<div class="r-fact"><b>Email</b><span>' + esc(meta.email) + '</span></div>' +
      '<div class="r-fact"><b>Phone</b><span>' + esc(meta.phone) + (meta.phone2 ? '<br>' + esc(meta.phone2) : '') + '</span></div>' +
      '<div class="r-fact"><b>School</b><span>' + esc(lang === 'zh' ? meta.locationZh : meta.locationEn) + '</span></div>' +
      '<p class="r-courses" style="margin-top:10px;">' + esc(contact.lead) + '</p>' +
      '</section>';

    el.readerPaper.innerHTML =
      '<header class="r-head"><div><h1 class="r-name">' + esc(meta.nameZh) + '</h1>' +
      '<p class="r-en">' + esc(meta.nameEn) + '</p>' +
      '<p class="r-role">' + esc(lang === 'zh' ? meta.roleZh : meta.roleEn) + '</p></div>' +
      '<div class="r-contact">' + esc(meta.email) + '<br>' + esc(meta.phone) + (meta.phone2 ? '<br>' + esc(meta.phone2) : '') + '<br>' + esc(lang === 'zh' ? meta.locationZh : meta.locationEn) + '</div></header>' +
      '<div class="r-grid"><div class="r-main">' + main + '</div><aside class="r-side">' + side + '</aside></div>' +
      '<footer class="r-foot"><span>' + esc(lang === 'zh' ? '王翰芝 · 個人簡歷' : 'Wang Hanzhi · Curriculum Vitae') + '</span><span>' + esc(lang === 'zh' ? '內容來自中英文簡歷' : 'Content from the Chinese and English CVs') + '</span></footer>';
  }

  function openReader() {
    if (state.reading) return;
    renderReader();
    state.reading = true;
    lastFocused = document.activeElement;
    el.reader.classList.add('is-open');
    el.reader.setAttribute('aria-hidden', 'false');
    document.body.classList.add('reading-open');
    setTimeout(function () {
      el.reader.focus({ preventScroll: true });
    }, 360);
  }
  function closeReader() {
    if (!state.reading) return;
    state.reading = false;
    el.reader.classList.remove('is-open');
    el.reader.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('reading-open');
    if (lastFocused && lastFocused.focus) { try { lastFocused.focus({ preventScroll: true }); } catch (e) { /* noop */ } }
  }

  // ------------------------------------------------------------------
  // Lightbox
  // ------------------------------------------------------------------
  function resetLightboxMedia() {
    el.lightboxVideo.pause();
    el.lightboxVideo.removeAttribute('src');
    el.lightboxVideo.load();
    el.lightboxImageHost.textContent = '';
    el.lightboxImageHost.hidden = true;
    el.lightbox.classList.remove('is-image');
    el.lightbox.setAttribute('aria-label', T('lightboxVideo'));
  }
  function revealLightbox(label) {
    el.lightboxCap.textContent = label || '';
    el.lightbox.classList.add('is-open');
    el.lightbox.setAttribute('aria-hidden', 'false');
    el.lightbox.focus({ preventScroll: true });
  }
  function openLightbox(src, label, poster) {
    lightboxReturn = document.activeElement;
    resetLightboxMedia();
    el.lightboxVideo.src = src;
    if (poster) el.lightboxVideo.poster = poster; else el.lightboxVideo.removeAttribute('poster');
    el.lightbox.setAttribute('aria-label', T('lightboxVideo'));
    revealLightbox(label);
    var play = el.lightboxVideo.play();
    if (play && play.catch) play.catch(function () { /* autoplay may be blocked */ });
  }
  function openImageLightbox(src, alt, label) {
    lightboxReturn = document.activeElement;
    resetLightboxMedia();
    var img = document.createElement('img');
    img.className = 'lightbox-image';
    img.id = 'lightboxImage';
    img.src = src;
    img.alt = alt || '';
    el.lightboxImageHost.appendChild(img);
    el.lightboxImageHost.hidden = false;
    el.lightbox.classList.add('is-image');
    el.lightbox.setAttribute('aria-label', T('lightboxImage'));
    revealLightbox(label);
  }
  function closeLightbox() {
    if (!el.lightbox.classList.contains('is-open')) return;
    el.lightbox.classList.remove('is-open');
    el.lightbox.setAttribute('aria-hidden', 'true');
    resetLightboxMedia();
    if (lightboxReturn && lightboxReturn.focus) {
      try { lightboxReturn.focus({ preventScroll: true }); } catch (e) { /* noop */ }
    }
  }

  // ------------------------------------------------------------------
  // Theme / sound / language
  // ------------------------------------------------------------------
  function toggleLang() {
    state.lang = state.lang === 'zh' ? 'en' : 'zh';
    store('whz-lang', state.lang);
    applyLanguage();
    showToast(state.lang === 'zh' ? '中文' : 'English');
  }

  function toggleTheme() {
    state.theme = state.theme === 'day' ? 'night' : 'day';
    document.documentElement.dataset.theme = state.theme;
    store('whz-theme', state.theme);
    if (world) world.setTheme(state.theme === 'night');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', state.theme === 'night' ? '#080f1d' : '#e7eef0');
    showToast(state.theme === 'night' ? T('night') : T('day'));
  }

  function toggleSound() {
    if (!ambience) ambience = new Ambience();
    if (state.sound) {
      ambience.stop();
      state.sound = false;
      document.documentElement.dataset.sound = 'off';
      showToast(T('soundOff'));
    } else {
      ambience.start();
      state.sound = true;
      document.documentElement.dataset.sound = 'on';
      showToast(T('soundOn'));
    }
    updateAria();
  }

  function Ambience() {
    var Ctx = window.AudioContext || window.webkitAudioContext;
    this.ctx = Ctx ? new Ctx() : null;
    this.nodes = [];
    this.timer = null;
    this.on = false;
  }
  Ambience.prototype.start = function () {
    if (!this.ctx) return;
    var self = this;
    if (this.on) { this.ctx.resume(); return; }
    this.on = true;
    this.ctx.resume();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(this.ctx.destination);
    this.filter = this.ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 520;
    this.filter.Q.value = 0.5;
    this.filter.connect(this.master);
    var freqs = [110, 164.81, 220, 329.63];
    freqs.forEach(function (f, i) {
      var o = self.ctx.createOscillator();
      var g = self.ctx.createGain();
      o.type = i < 2 ? 'sine' : 'triangle';
      o.frequency.value = f;
      o.detune.value = (i - 1.5) * 4;
      g.gain.value = i === 3 ? 0.025 : 0.05;
      o.connect(g); g.connect(self.filter); o.start();
      self.nodes.push(o);
    });
    var lfo = this.ctx.createOscillator();
    var lg = this.ctx.createGain();
    lfo.frequency.value = 0.06;
    lg.gain.value = 180;
    lfo.connect(lg); lg.connect(this.filter.frequency); lfo.start();
    this.nodes.push(lfo);
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.setValueAtTime(0, this.ctx.currentTime);
    this.master.gain.linearRampToValueAtTime(0.12, this.ctx.currentTime + 2.5);
    this.timer = setInterval(function () { self.chime(); }, 7600);
  };
  Ambience.prototype.chime = function () {
    if (!this.on || !this.ctx) return;
    var notes = [440, 493.88, 554.37, 659.25, 739.99];
    var f = notes[Math.floor(Math.random() * notes.length)];
    var o = this.ctx.createOscillator();
    var g = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.value = f;
    g.gain.value = 0;
    o.connect(g); g.connect(this.master);
    var t = this.ctx.currentTime;
    g.gain.linearRampToValueAtTime(0.035, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3.2);
    o.start(t); o.stop(t + 3.3);
  };
  Ambience.prototype.stop = function () {
    if (!this.ctx || !this.on) return;
    this.on = false;
    clearInterval(this.timer);
    var t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setValueAtTime(this.master.gain.value, t);
    this.master.gain.linearRampToValueAtTime(0, t + 0.9);
    setTimeout(function () { if (this.ctx) this.ctx.suspend(); }.bind(this), 1100);
  };

  // ------------------------------------------------------------------
  // Copy / toast
  // ------------------------------------------------------------------
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) { /* noop */ }
    document.body.removeChild(ta);
    return true;
  }
  function showToast(text) {
    el.toast.textContent = text;
    el.toast.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.classList.remove('is-on'); }, 1800);
  }

  // ------------------------------------------------------------------
  // Events
  // ------------------------------------------------------------------
  function bindEvents() {
    document.addEventListener('click', function (e) {
      var target = e.target.closest('[data-action]');
      if (!target) return;
      var action = target.dataset.action;
      if (action === 'start') { enterTour(); }
      else if (action === 'intro') { returnToIntro(); }
      else if (action === 'reading') { openReader(); }
      else if (action === 'closeReader') { closeReader(); }
      else if (action === 'print') { window.print(); }
      else if (action === 'home') { toggleOverview(); }
      else if (action === 'prev') { prev(); }
      else if (action === 'next') { next(); }
      else if (action === 'closeCard') { closeCard(); }
      else if (action === 'lang') { toggleLang(); }
      else if (action === 'theme') { toggleTheme(); }
      else if (action === 'sound') { toggleSound(); }
      else if (action === 'deck') { openDeck(); }
      else if (action === 'deckStop') {
        var di = Number(target.dataset.stop);
        closeDeck();
        if (!state.started) { startAt(di); } else { goTo(di); }
      }
      else if (action === 'closeDeck') { closeDeck(); }
      else if (action === 'closeLightbox') { closeLightbox(); }
    });

    el.lightbox.addEventListener('click', function (e) {
      if (e.target === el.lightbox) closeLightbox();
    });

    if (el.cardBody) {
      el.cardBody.addEventListener('scroll', updateScrollFade, { passive: true });
    }

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (state.deckOpen) { closeDeck(); return; }
        if (state.traveling) {
          if (world) world.skipTravel();
          return;
        }
        if (el.lightbox.classList.contains('is-open')) { closeLightbox(); return; }
        if (state.reading) { closeReader(); return; }
        if (state.cardOpen) { closeCard(); return; }
        if (!state.overview && state.started) { toggleOverview(); }
        return;
      }
      if (state.reading || el.lightbox.classList.contains('is-open') || state.deckOpen) return;
      if (state.traveling && (e.key === ' ' || e.key === 'Enter')) {
        if (world && world.skipTravel()) {
          e.preventDefault();
          return;
        }
      }
      var tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      var key = e.key.toLowerCase();
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        next();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        prev();
      } else if (e.key === ' ' && e.target === document.body) {
        e.preventDefault();
        if (state.direction < 0) prev(); else next();
      } else if (key === 'n') {
        toggleTheme();
      } else if (key === 'l') {
        toggleLang();
      } else if (key === 'r') {
        openReader();
      } else if (key === 'm') {
        toggleSound();
      }
    });

    // Clicking the scene mid-drive skips straight to the stop (capture phase,
    // so the canvas never treats it as the start of a drag). The pointerup of
    // that same gesture is swallowed too, otherwise it would pick a shop and
    // immediately start another trip.
    var sceneWrap = document.querySelector('.scene-wrap');
    var skipPointer = null;
    if (sceneWrap) {
      sceneWrap.addEventListener('pointerdown', function (e) {
        skipPointer = null;
        if (!state.traveling || !world) return;
        if (world.skipTravel()) {
          skipPointer = e.pointerId;
          e.stopPropagation();
        }
      }, true);
      sceneWrap.addEventListener('pointerup', function (e) {
        if (skipPointer == null || e.pointerId !== skipPointer) return;
        skipPointer = null;
        e.stopPropagation();
      }, true);
      sceneWrap.addEventListener('pointercancel', function () { skipPointer = null; }, true);
    }

    el.canvas.addEventListener('wheel', function (e) {
      if (!state.started || state.reading || state.cardOpen) return;
      if (Math.abs(e.deltaY) < 6) return;
      var now = Date.now();
      if (now - lastWheel < 850) return;
      lastWheel = now;
      e.preventDefault();
      // Wheel down = one floor down, wheel up = one floor up.
      if (e.deltaY > 0) prev(); else next();
    }, { passive: false });

    window.addEventListener('resize', function () {
      if (world) world.resize();
      updateScrollFade();
      if (state.deckOpen && window.innerWidth > 980) closeDeck();
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        if (el.lightboxVideo && !el.lightboxVideo.paused) el.lightboxVideo.pause();
      }
    });
  }

  // expose a tiny debug handle for screenshots and QA
  window.__cv = {
    state: state,
    world: function () { return world; },
    goTo: function (i) { if (!state.started) startAt(i); else goTo(i); },
    openCard: openCard,
    closeCard: closeCard,
    lang: function (l) { state.lang = l; applyLanguage(); },
    theme: function (t) { state.theme = t; document.documentElement.dataset.theme = t; if (world) world.setTheme(t === 'night'); },
    overview: function () { if (world) world.goOverview(); closeCard(); },
    reader: openReader
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
