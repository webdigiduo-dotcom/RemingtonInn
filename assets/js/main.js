/* Remington Inn: interactions and motion.
   Uses GSAP + ScrollTrigger + Lenis (assets/js/vendor). If they are missing, or the
   visitor prefers reduced motion, every page still works as a plain, static layout. */
(() => {
  const root = document.documentElement;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const BOOKING = 'https://letsbook.me/booking/remingtoninnextendedstay';
  const EMAIL = 'info@remingtoninn.com';

  if (!window.gsap || !window.ScrollTrigger) root.className = 'still';
  const motion = root.classList.contains('js');
  const wide = matchMedia('(min-width: 861px)');

  /* Smooth scroll ------------------------------------------------------ */
  let lenis;
  if (motion) {
    gsap.registerPlugin(ScrollTrigger);
    if (window.Lenis) {
      lenis = new Lenis({ lerp: 0.09, anchors: { offset: -80 } });
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(t => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
    }
  }

  /* Gate: doors open on arrival and close before a page change ---------- */
  const open = () => root.classList.add('gate-open');
  if (motion) {
    const first = root.classList.contains('first-visit');
    const heroReady = $('[data-hero]')?.decode?.().catch(() => {}) || Promise.resolve();
    const beat = new Promise(r => setTimeout(r, first ? 1500 : 80));
    const limit = new Promise(r => setTimeout(r, 2800));
    Promise.race([Promise.all([heroReady, beat]), limit]).then(() => { open(); enter(); });

    document.addEventListener('click', e => {
      const a = e.target.closest('a[href]');
      if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target) return;
      const url = new URL(a.href, location.href);
      if (url.protocol !== location.protocol || url.host !== location.host || url.pathname === location.pathname) return;
      e.preventDefault();
      root.classList.remove('first-visit');
      root.classList.add('gate-closing');
      root.classList.remove('gate-open');
      setTimeout(() => { location.href = url.href; }, 720);
    });
    // Returning with the browser's back button must never show closed doors
    addEventListener('pageshow', e => { if (e.persisted) { root.classList.remove('gate-closing', 'menu-open'); open(); } });
  }

  function enter() {
    const t = gsap.timeline({ defaults: { duration: 1.7, ease: 'power3.out' } });
    if ($('.arrival')) {
      t.from('.arrival .leaf img', { scale: 1.14, duration: 2.2 }, 0)
        .from('.arrival .leaf--l span', { xPercent: 30 }, .15)
        .from('.arrival .leaf--r span', { xPercent: -45 }, .15)
        .from('.arrival__foot', { yPercent: 160, duration: 1.3 }, .5);
    } else if ($('.top')) {
      t.from('.top__img', { scale: 1.12, duration: 2.2 }, 0)
        .from('.top__copy h1', { x: -90 }, .1)
        .from('.top__copy p', { x: 90, opacity: 0 }, .1);
    }
  }

  /* Header --------------------------------------------------------------- */
  const head = $('.head');
  let lastY = scrollY;
  const onScroll = () => {
    const y = scrollY;
    if (Math.abs(y - lastY) > 6) {
      head.classList.toggle('is-away', y > lastY && y > 200 && !root.classList.contains('menu-open'));
      lastY = y;
    }
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const toggle = $('.head__toggle');
  const setMenu = on => {
    root.classList.toggle('menu-open', on);
    toggle.setAttribute('aria-expanded', on);
    toggle.textContent = on ? 'Close' : 'Menu';
    on ? lenis?.stop() : lenis?.start();
  };
  toggle.addEventListener('click', () => setMenu(!root.classList.contains('menu-open')));
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && root.classList.contains('menu-open')) { setMenu(false); toggle.focus(); }
  });
  matchMedia('(min-width: 1181px)').addEventListener('change', e => e.matches && setMenu(false));
  $$('.head nav a').forEach(a => a.addEventListener('click', () => setMenu(false)));

  /* Booking -------------------------------------------------------------- */
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const plus = (s, n) => { const d = new Date(s + 'T12:00'); d.setDate(d.getDate() + n); return iso(d); };
  const today = iso(new Date());
  const stay = { checkin: today, checkout: plus(today, 1), adults: '2', children: '0' };
  const bookingUrl = () => `${BOOKING}?${new URLSearchParams(stay)}`;
  let chosen = false; // true once the visitor has set or submitted their dates
  const forms = $$('[data-book-form]');

  const syncStay = () => {
    if (!stay.checkin || stay.checkin < today) stay.checkin = today;
    if (!stay.checkout || stay.checkout <= stay.checkin) stay.checkout = plus(stay.checkin, 1);
    forms.forEach(f => {
      f.elements.checkin.min = today;
      f.elements.checkout.min = plus(stay.checkin, 1);
      Object.keys(stay).forEach(k => { f.elements[k].value = stay[k]; });
    });
    $$('[data-book], [data-way=online]').forEach(a => { a.href = bookingUrl(); });
  };
  forms.forEach(f => {
    f.addEventListener('change', e => { chosen = true; stay[e.target.name] = e.target.value; syncStay(); });
    f.addEventListener('submit', e => { e.preventDefault(); chosen = true; syncStay(); window.open(bookingUrl(), '_blank', 'noopener'); });
  });
  syncStay();

  /* Booking buttons open the same three choices; data-book="direct" goes straight to the booking engine */
  const ways = $('.ways');
  const nice = s => new Date(s + 'T12:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  const guests = () => `${stay.adults} ${stay.adults === '1' ? 'adult' : 'adults'}${stay.children === '0' ? '' : `, ${stay.children} ${stay.children === '1' ? 'child' : 'children'}`}`;
  function openWays(room) {
    syncStay();
    const line = $('.ways__stay', ways);
    const bits = [room, chosen && `${nice(stay.checkin)} to ${nice(stay.checkout)}, ${guests()}`].filter(Boolean);
    line.textContent = bits.join('. ');
    line.hidden = !bits.length;
    const body = [
      'Hello,', '', 'I would like to ask about a booking.', '',
      `Room: ${room || ''}`,
      `Check-in: ${chosen ? nice(stay.checkin) : ''}`,
      `Check-out: ${chosen ? nice(stay.checkout) : ''}`,
      `Guests: ${chosen ? guests() : ''}`, '', 'Name: ', 'Phone: '
    ].join('\r\n');
    $('[data-way=email]', ways).href = `mailto:${EMAIL}?subject=${encodeURIComponent(`Booking enquiry${room ? `: ${room}` : ''}`)}&body=${encodeURIComponent(body)}`;
    ways.classList.remove('is-closing');
    ways.showModal();
    lenis?.stop();
  }
  const closeWays = () => {
    if (!motion) return ways.close();
    ways.classList.add('is-closing');
    setTimeout(() => { if (ways.classList.contains('is-closing')) ways.close(); }, 340);
  };
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-book]');
    if (!a || a.dataset.book === 'direct' || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    openWays(a.dataset.room);
  });
  ways.addEventListener('click', e => { const r = ways.getBoundingClientRect(), out = e.target === ways && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom); if (out || e.target.closest('.ways__close, [data-way]')) closeWays(); });
  ways.addEventListener('cancel', e => { e.preventDefault(); closeWays(); });
  ways.addEventListener('close', () => { ways.classList.remove('is-closing'); lenis?.start(); });

  /* Floating icons: on phones they wait for the hero and step aside for the booking form */
  const float = $('.float'), formScene = $('.leave');
  const hang = () => {
    const f = formScene?.getBoundingClientRect();
    float.classList.toggle('is-off', scrollY < innerHeight * .6 || !!f && f.top < innerHeight * .5 && f.bottom > innerHeight * .6);
  };
  addEventListener('scroll', hang, { passive: true });
  addEventListener('resize', hang);
  hang();

  /* Colour themes: values live in style.css; the choice is kept for the next visit
     and applied early by the small script in each page's <head> */
  const THEMES = [
    ['navy', 'Navy and brick', '#0b2740', '#e5a53f', '#96402d'],
    ['teal', 'River teal', '#0f3a3d', '#e0b04c', '#a2452c'],
    ['pine', 'Arkansas pine', '#1f3527', '#d9a441', '#8a4a24'],
    ['burgundy', 'Warm burgundy', '#43141f', '#dba550', '#8c2f39'],
    ['charcoal', 'Modern charcoal', '#24282c', '#d8a24a', '#a34a28']
  ];
  float.insertAdjacentHTML('beforeend', `<button type="button" aria-label="Color theme" aria-expanded="false" aria-controls="tones"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.500c3.200 3.700 5.500 6.600 5.500 10a5.500 5.500 0 0 1-11 0c0-3.400 2.300-6.300 5.500-10z"/><path d="M12 16.500a3 3 0 0 0 3-3"/></svg><span aria-hidden="true">Colors</span></button>
    <div class="tones" id="tones" role="group" aria-label="Color theme" hidden><p>Color theme</p>${THEMES.map(([id, name, a, b, c]) => `<button type="button" data-tone="${id}"><i style="background:linear-gradient(90deg, ${a} 50%, ${b} 50% 75%, ${c} 75%)" aria-hidden="true"></i>${name}</button>`).join('')}</div>`);
  const tonesBtn = $(':scope > button', float), tones = $('.tones', float);
  const showTones = on => { tones.hidden = !on; tonesBtn.setAttribute('aria-expanded', on); };
  const setTheme = id => {
    if (!THEMES.some(t => t[0] === id)) id = 'navy';
    root.dataset.theme = id;
    $$('[data-tone]', tones).forEach(b => b.setAttribute('aria-pressed', b.dataset.tone === id));
    $('meta[name=theme-color]').content = THEMES.find(t => t[0] === id)[2];
    dispatchEvent(new Event('themechange'));
  };
  setTheme(root.dataset.theme);
  tonesBtn.addEventListener('click', () => showTones(tones.hidden));
  tones.addEventListener('click', e => {
    const b = e.target.closest('[data-tone]');
    if (!b) return;
    setTheme(b.dataset.tone);
    try { localStorage.setItem('theme', b.dataset.tone); } catch (err) {}
  });
  document.addEventListener('click', e => { if (!float.contains(e.target)) showTones(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !tones.hidden) { showTones(false); tonesBtn.focus(); } });

  /* Sliding pictures: the next one rolls across like a barn door ---------- */
  function slider(box) {
    const slides = $$('.slide', box);
    let at = 0, z = 1;
    return {
      get at() { return at; },
      go(i, dir) {
        i = (i + slides.length) % slides.length;
        if (i === at) return;
        dir = dir || (i > at ? 1 : -1);
        const prev = slides[at], next = slides[i];
        at = i;
        next.classList.add('is-on');
        if (!motion) { prev.classList.remove('is-on'); return; }
        const img = $('img', next);
        gsap.killTweensOf([next, img]);
        gsap.set(next, { zIndex: ++z, xPercent: 0, x: 0 });
        gsap.fromTo(next, { xPercent: 100 * dir }, {
          xPercent: 0, duration: 1.05, ease: 'power3.inOut',
          onComplete: () => slides.forEach((s, n) => n !== at && s.classList.remove('is-on'))
        });
        gsap.fromTo(img, { xPercent: -65 * dir }, { xPercent: 0, duration: 1.05, ease: 'power3.inOut' });
        gsap.to($('img', prev), { xPercent: -18 * dir, duration: 1.05, ease: 'power3.inOut', onComplete() { gsap.set(this.targets(), { xPercent: 0 }); } });
      }
    };
  }

  /* Autoplay: runs only while on screen, waits while a keyboard user is inside, and can
     always be paused. Visitors who prefer reduced motion get no autoplay at all. */
  const ICON = '<svg class="off" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M9 5v14M15 5v14"/></svg><svg class="on" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg>';
  function pauseButton(host, what, onChange) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'pause'; b.innerHTML = ICON;
    const label = () => b.setAttribute('aria-label', `${b.classList.contains('is-paused') ? 'Play' : 'Pause'} ${what}`);
    b.addEventListener('click', () => { onChange(b.classList.toggle('is-paused')); label(); });
    label();
    host.append(b);
    return b;
  }
  function autoplay(box, nav, what, next, ms, { hover = false, always = false } = {}) {
    if (!motion) return { again() {} };
    let seen = always, held = false, paused = false, t;
    const again = () => { clearTimeout(t); if (seen && !held && !paused && !document.hidden) t = setTimeout(() => { next(); again(); }, ms); };
    pauseButton(nav, what, p => { paused = p; again(); });
    if (!always) new IntersectionObserver(([e]) => { seen = e.isIntersecting; again(); }, { threshold: .35 }).observe(box);
    document.addEventListener('visibilitychange', again);
    box.addEventListener('focusin', e => { held = e.target.matches(':focus-visible'); again(); });
    box.addEventListener('focusout', () => { held = false; again(); });
    if (hover) {
      box.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { held = true; again(); } });
      box.addEventListener('pointerleave', () => { held = false; again(); });
    }
    return { again, run(on) { seen = on; again(); } };
  }

  /* Hero film ------------------------------------------------------------- */
  const film = $('.arrival__film');
  if (film && motion && !navigator.connection?.saveData) {
    const screens = $$('.arrival .leaf').map(l => { const c = document.createElement('canvas'); $('img', l).after(c); return c; });
    const pens = screens.map(c => c.getContext('2d', { alpha: false }));
    let near = true, paused = false, last = -1, shade;
    const tall = matchMedia('(max-aspect-ratio: 4/5)');
    const load = () => { film.src = tall.matches ? film.dataset.tall : film.dataset.wide; last = -1; shade = null; play(); };
    const play = () => { near && !paused && !document.hidden ? film.play().catch(() => {}) : film.pause(); };
    const paint = () => {
      if (film.readyState < 2 || film.currentTime === last) return;
      last = film.currentTime;
      screens.forEach((c, i) => {
        if (c.width !== film.videoWidth) { c.width = film.videoWidth; c.height = film.videoHeight; }
        const pen = pens[i];
        pen.drawImage(film, 0, 0);
        // Shading is painted into the frame: as a separate layer its edge glints at the join
        if (!shade) {
          const tone = getComputedStyle(root).getPropertyValue('--shade');
          shade = pen.createLinearGradient(0, 0, 0, c.height);
          [[0, .74], [.27, .1], [.5, .34], [1, .84]].forEach(([at, a]) => shade.addColorStop(at, `rgba(${tone}, ${a})`));
        }
        pen.fillStyle = shade;
        pen.fillRect(0, 0, c.width, c.height);
        c.classList.add('is-on');
      });
    };
    gsap.ticker.add(paint);
    const start = () => setTimeout(load, 300);
    document.readyState === 'complete' ? start() : addEventListener('load', start);
    tall.addEventListener('change', load);
    addEventListener('themechange', () => { shade = null; last = -1; });
    document.addEventListener('visibilitychange', play);
    // The doors are fully open after about two screens of scrolling
    addEventListener('scroll', () => { const n = scrollY < innerHeight * 1.7; if (n !== near) { near = n; play(); } }, { passive: true });
    pauseButton($('.arrival__foot'), 'film', p => { paused = p; play(); });
  }

  /* Rooms mega menu: hover or button on desktop, accordion in the phone menu */
  const mega = $('.has-mega');
  if (mega) {
    const btn = $('.mega__btn', mega), big = matchMedia('(min-width: 1181px)');
    const pics = slider($('.mega__pic', mega));
    let timer;
    const setMega = on => { clearTimeout(timer); root.classList.toggle('mega-open', on); btn.setAttribute('aria-expanded', on); };
    const isOpen = () => root.classList.contains('mega-open');
    const mouse = fn => e => { if (e.pointerType === 'mouse' && big.matches) { clearTimeout(timer); timer = setTimeout(fn, e.type === 'pointerenter' ? 90 : 260); } };
    mega.addEventListener('pointerenter', mouse(() => setMega(true)));
    mega.addEventListener('pointerleave', mouse(() => setMega(false)));
    btn.addEventListener('click', () => setMega(!isOpen()));
    mega.addEventListener('focusout', e => { if (big.matches && e.relatedTarget && !mega.contains(e.relatedTarget)) setMega(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen()) { setMega(false); btn.focus(); } });
    document.addEventListener('pointerdown', e => { if (isOpen() && big.matches && !mega.contains(e.target)) setMega(false); });
    big.addEventListener('change', () => setMega(false));
    let from;
    addEventListener('scroll', () => { if (!isOpen()) from = scrollY; else if (big.matches && Math.abs(scrollY - from) > 80) setMega(false); }, { passive: true });
    $$('[data-shot]', mega).forEach(a => ['pointerenter', 'focus'].forEach(ev => a.addEventListener(ev, () => { if (big.matches) pics.go(+a.dataset.shot); })));
    $$('.mega a', mega).forEach(a => a.addEventListener('click', () => setMega(false)));
  }

  $$('.room__pics').forEach(box => {
    const s = slider(box);
    const auto = autoplay(box, $('.room__nav', box), 'photos', () => s.go(s.at + 1, 1), 3800);
    $('[data-prev]', box)?.addEventListener('click', () => { s.go(s.at - 1, -1); auto.again(); });
    $('[data-next]', box)?.addEventListener('click', () => { s.go(s.at + 1, 1); auto.again(); });
  });

  /* Amenity tiles: the tiles and autoplay both drive one slider */
  function showcase(box, pics, nav, buttons, what, ms, onChange) {
    const s = slider(pics);
    const go = (i, dir) => {
      s.go(i, dir);
      buttons.forEach((b, n) => n === s.at ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
      onChange?.(s.at);
    };
    const auto = autoplay(pics, nav, what, () => go(s.at + 1, 1), ms);
    buttons.forEach((b, n) => b.addEventListener('click', () => { go(n); auto.again(); }));
    $('[data-prev]', nav)?.addEventListener('click', () => { go(s.at - 1, -1); auto.again(); });
    $('[data-next]', nav)?.addEventListener('click', () => { go(s.at + 1, 1); auto.again(); });
    return { go, auto };
  }
  const comfort = $('.comfort__grid');
  if (comfort) showcase(comfort, $('.comfort__pics', comfort), $('.comfort__nav', comfort), $$('li button', comfort), 'amenities', 3800);

  /* Strips (home rooms, outdoor photographs): move on by themselves, or by swipe and arrows */
  function strip(box, nav, what, ms, opts) {
    if (!box) return;
    const items = [...box.firstElementChild.children];
    const step = dir => {
      const max = box.scrollWidth - box.clientWidth, x = box.scrollLeft, pad = items[0].offsetLeft;
      const stops = items.map(i => Math.min(i.offsetLeft - pad, max));
      let to = dir > 0 ? stops.find(s => s > x + 12) : stops.filter(s => s < x - 12).pop();
      if (to === undefined) to = dir > 0 ? 0 : max;
      box.scrollTo({ left: to, behavior: motion ? 'smooth' : 'auto' });
    };
    const auto = autoplay(box, nav, what, () => step(1), ms, opts);
    $('[data-prev]', nav).addEventListener('click', () => { step(-1); auto.again(); });
    $('[data-next]', nav).addEventListener('click', () => { step(1); auto.again(); });
    box.addEventListener('scroll', () => auto.again(), { passive: true });
  }
  strip($('.walk__stage'), $('.walk__nav'), 'photos', 3600);
  strip($('.stays'), $('.stays__nav'), 'rooms', 2000, { hover: true });

  /* Filters (rooms, gallery) --------------------------------------------- */
  $$('.filters').forEach(bar => {
    const items = $$('[data-tags]');
    bar.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      $$('button', bar).forEach(x => x.setAttribute('aria-pressed', x === b));
      items.forEach(it => { it.hidden = b.dataset.f !== 'all' && !it.dataset.tags.split(' ').includes(b.dataset.f); });
      if (motion) {
        gsap.fromTo(items.filter(i => !i.hidden), { opacity: 0 }, { opacity: 1, duration: .7, clearProps: 'opacity' });
        ScrollTrigger.refresh();
      }
    });
  });

  // rooms.html?stay=long opens with that category chosen; a link to one room always shows it
  const stayType = new URLSearchParams(location.search).get('stay');
  if (stayType) $$('.filters button').find(b => b.dataset.f === stayType)?.click();
  addEventListener('hashchange', () => {
    const room = document.getElementById(location.hash.slice(1));
    if (room?.hidden) { $('.filters [data-f=all]').click(); room.scrollIntoView(); }
  });

  /* City panels ------------------------------------------------------------ */
  const panels = $$('.panel');
  const openPanel = p => panels.forEach(x => {
    x.classList.toggle('is-open', x === p);
    $('button', x).setAttribute('aria-expanded', x === p);
  });
  panels.forEach(p => {
    let wait;
    $('button', p).addEventListener('click', () => { openPanel(p); $('a', p).focus({ preventScroll: true }); });
    p.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') wait = setTimeout(() => openPanel(p), 160); });
    p.addEventListener('pointerleave', () => clearTimeout(wait));
  });
  if (panels.length) {
    const box = $('.panels'), nav = document.createElement('div');
    nav.className = 'panels__nav';
    if (motion) box.after(nav);
    autoplay(box, nav, 'attractions', () => openPanel(panels[(panels.findIndex(p => p.classList.contains('is-open')) + 1) % panels.length]), 4200, { hover: true });
  }

  /* Gallery viewer ----------------------------------------------------------- */
  const viewer = $('.viewer');
  if (viewer) {
    const stage = $('.viewer__img', viewer), cap = $('.viewer__bar p', viewer);
    let set = [], at = 0;
    const show = (i, dir) => {
      at = (i + set.length) % set.length;
      const thumb = $('img', set[at]);
      const el = document.createElement('div');
      el.className = 'slide is-on';
      const im = new Image(); im.src = set[at].dataset.full; im.alt = thumb.alt;
      el.append(im);
      const old = $$('.slide', stage);
      stage.append(el);
      cap.textContent = `${thumb.alt} (${at + 1} of ${set.length})`;
      const clear = () => old.forEach(o => o.remove());
      if (!motion || !dir) return clear();
      gsap.fromTo(el, { xPercent: 100 * dir }, { xPercent: 0, duration: .85, ease: 'power3.inOut', onComplete: clear });
      gsap.to(old, { xPercent: -100 * dir, duration: .85, ease: 'power3.inOut' });
    };
    $('.shots').addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      set = $$('.shots button').filter(x => !x.hidden);
      viewer.showModal(); lenis?.stop(); show(set.indexOf(b)); auto.run?.(true);
    });
    const auto = autoplay(viewer, $('[data-next]', viewer).parentNode, 'slideshow', () => show(at + 1, 1), 4200, { always: true });
    auto.run?.(false);
    $('[data-prev]', viewer).addEventListener('click', () => { show(at - 1, -1); auto.again(); });
    $('[data-next]', viewer).addEventListener('click', () => { show(at + 1, 1); auto.again(); });
    $('.viewer__close', viewer).addEventListener('click', () => viewer.close());
    viewer.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft') show(at - 1, -1);
      if (e.key === 'ArrowRight') show(at + 1, 1);
    });
    viewer.addEventListener('close', () => { auto.run?.(false); lenis?.start(); set[at]?.focus(); });
  }

  /* Contact form: opens the visitor's email app with everything filled in ------ */
  const form = $('.form');
  if (form) {
    form.elements.checkin.min = today;
    form.elements.checkin.addEventListener('change', () => { if (form.elements.checkin.value) form.elements.checkout.min = plus(form.elements.checkin.value, 1); });
    form.addEventListener('submit', e => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(form));
      const lines = [
        ['Name', `${f.first} ${f.last}`], ['Email', f.email], ['Phone', f.phone],
        ['Check-in', f.checkin], ['Check-out', f.checkout], ['Room', f.room]
      ].filter(l => l[1]).map(l => l.join(': '));
      location.href = `mailto:${EMAIL}?subject=${encodeURIComponent(`Question from ${f.first} ${f.last}`)}&body=${encodeURIComponent(`${lines.join('\n')}\n\n${f.message}`)}`;
      $('[role=status]', form).textContent = `Your email app should now be open with the message ready to send. If it isn't, write to ${EMAIL} or call +1 (501) 801-0188.`;
    });
  }

  /* Scroll scenes ------------------------------------------------------------- */
  if (!motion) return;
  const scrub = (trigger, start, end, more) => ({ scrollTrigger: { trigger, start, end, scrub: true, ...more } });

  if ($('.arrival')) {
    gsap.timeline({ defaults: { ease: 'none' }, ...scrub('.arrival', 'top top', 'bottom bottom') })
      .to('.arrival__foot', { opacity: 0, y: 60, duration: .14 }, .02)
      .set('.arrival__foot', { visibility: 'hidden' }, .17)
      .to('.arrival .leaf--l', { xPercent: -101, ease: 'power2.inOut', duration: .66 }, .08)
      .to('.arrival .leaf--r', { xPercent: 101, ease: 'power2.inOut', duration: .66 }, .08)
      .fromTo('.arrival__room img', { scale: 1.32 }, { scale: 1, duration: .92, ease: 'power1.out' }, .08)
      .from('.arrival__copy h2', { x: -140, opacity: 0, duration: .24, ease: 'power2.out' }, .58)
      .from('.arrival__copy p', { x: 140, opacity: 0, duration: .24, ease: 'power2.out' }, .58)
      .to({}, { duration: .1 });
  }

  if ($('.leave')) {
    gsap.set('.leave .leaf--l', { xPercent: -101 });
    gsap.set('.leave .leaf--r', { xPercent: 101 });
    gsap.timeline({ defaults: { ease: 'power2.inOut', duration: .6 }, ...scrub('.leave', 'top top', 'bottom bottom') })
      .to('.leave .leaf--l', { xPercent: 0 }, .3)
      .to('.leave .leaf--r', { xPercent: 0 }, .3)
      .to('.leave__scene', { scale: .94, opacity: .4 }, .3)
      .to({}, { duration: .1 });
  }

  // Photographs open from the centre, once, like a pair of doors
  $$('[data-doors]').forEach(el => gsap.fromTo(el, { clipPath: 'inset(0% 42% 0% 42%)' }, {
    clipPath: 'inset(0% 0% 0% 0%)', ease: 'power1.inOut', ...scrub(el, 'top 96%', 'top 38%')
  }));
  $$('[data-drift]').forEach(img => gsap.fromTo(img, { yPercent: -7 }, { yPercent: 7, ease: 'none', ...scrub(img.parentNode, 'top bottom', 'bottom top') }));
  $$('.top__img img').forEach(img => gsap.to(img, { yPercent: 9, ease: 'none', ...scrub('.top', 'top top', 'bottom top') }));

  // Large headings settle along the rail: first line from the left, second from the right
  $$('[data-rail] > span').forEach((s, i) => {
    s.style.display = 'block';
    gsap.fromTo(s, { x: (s.previousElementSibling ? 1 : -1) * Math.min(innerWidth * .07, 110) }, { x: 0, ease: 'power2.out', ...scrub(s.parentNode, 'top 100%', 'top 48%') });
  });

  document.fonts?.ready.then(() => ScrollTrigger.refresh());
  addEventListener('load', () => {
    ScrollTrigger.refresh();
    // Land on a linked room once every scene has its final height
    const target = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
    if (target) setTimeout(() => {
      const y = target.getBoundingClientRect().top + scrollY - 90;
      lenis ? lenis.scrollTo(y, { immediate: true, force: true }) : scrollTo(0, y);
    }, 60);
  });
})();
