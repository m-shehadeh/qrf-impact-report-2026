// ---------- Back to top button: shown once the reader has scrolled past the first screen ----------
// Plain JS (works even if GSAP fails to load); the click itself uses the smooth "#top" scroll below.
{
  const toTop = document.querySelector('.to-top');
  if (toTop) {
    document.documentElement.classList.add('to-top-js');   // its own flag: the privacy page has no GSAP, so no .js class
    let ticking = false;
    const update = () => { toTop.classList.toggle('is-visible', window.scrollY > window.innerHeight); ticking = false; };
    window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  }
}

// ---------- Language menu (<details>): close on a click outside it, and on Escape (focus back on the toggle) ----------
document.querySelectorAll('.lang-menu').forEach((menu) => {
  document.addEventListener('click', (e) => { if (menu.open && !menu.contains(e.target)) menu.open = false; });
  menu.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus(); }
  });
});

// ---------- Animation (GSAP) ----------
// If GSAP didn't load (offline, blocked CDN), show everything as-is.
if (typeof gsap === 'undefined' || typeof SplitText === 'undefined' || typeof ScrollTrigger === 'undefined' || typeof ScrollToPlugin === 'undefined') {
  document.documentElement.classList.remove('js');
} else {
  gsap.registerPlugin(ScrollTrigger, ScrollToPlugin, SplitText);

  // Smooth scroll for in-page links (replaces CSS scroll-behavior, which breaks ScrollTrigger).
  // Reduced motion: jump instantly.
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', (e) => {
      const href = link.getAttribute('href');
      if (href === '#') return;   // placeholder links (e.g. "Download PDF" until the PDF exists)
      const target = document.querySelector(href);
      if (!target) return;
      e.preventDefault();
      gsap.to(window, {
        duration: reduceMotion.matches ? 0 : 1,
        ease: 'power2.inOut',
        // header isn't fixed, so no offset; "#top" (logo) goes to the very top so the header shows
        scrollTo: { y: link.hash === '#top' ? 0 : target },
      });
      target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    });
  });

  // One number format for every statistic on the page: thousands with commas, Western digits (en-US).
  const countFormat = new Intl.NumberFormat('en-US');

  // ---------- 2026 at a glance: pinned scroll story (motion on only) ----------
  // One fixed stage, five programmes. Scrolling plays one timeline (scrubbed, snapping to each programme).
  // Each change: the old programme leaves (name, then figures, staggered); the full-width wave keeps its
  // shape and shifts to the next programme's colour while the photo in the grey arch cross-fades; the new programme arrives
  // and its figures count up. After Edraak the pin releases into the rest of the page.
  // Final values stay in the HTML (screen readers read those); the counting copies are aria-hidden.
  function buildGlanceStory() {
    const glance = document.querySelector('.glance');
    if (!glance) return () => {};
    const stage = glance.querySelector('.glance__stage');
    const scenes = gsap.utils.toArray('.glance__scene', glance);
    const photos = gsap.utils.toArray('.glance__photo', glance);
    const steps = gsap.utils.toArray('.glance__step', glance);
    const wave = glance.querySelector('.glance__wave');
    const css = (el, prop) => getComputedStyle(el).getPropertyValue(prop).trim();
    const rtl = document.documentElement.dir === 'rtl';

    glance.classList.add('is-story');   // switches the CSS to the pinned stage layout

    // Counting copies, stacked over each final value (the final keeps the width steady: Poppins has no tabular digits)
    const counters = [...glance.querySelectorAll('.glance__num')].map((num) => {
      const el = document.createElement('bdi');
      el.className = 'glance__num-count';
      el.setAttribute('aria-hidden', 'true');
      num.append(el);
      const prefix = num.dataset.prefix || '';
      const suffix = num.dataset.suffix || '';
      const c = { el, value: +num.dataset.value, show: (v) => { el.textContent = prefix + countFormat.format(Math.round(v)) + suffix; } };
      c.show(c.value);
      return c;
    });
    const countersOf = (scene) => counters.filter((c) => scene.contains(c.el));
    const countUp = (c, duration) => {
      const o = { v: 0 };
      return gsap.fromTo(o, { v: 0 }, { v: c.value, duration, ease: 'power2.out', immediateRender: false, onUpdate: () => c.show(o.v) });
    };

    // The wave (owner's Figma "Frame 7"): one fixed shape that takes each programme's colour
    const fills = scenes.map((s) => css(s, '--glance-wave'));

    // Starting state: programme 1 showing, the others hidden
    scenes.slice(1).forEach((s) => gsap.set(s.querySelectorAll('.glance__name, .glance__figures li'), { autoAlpha: 0 }));
    gsap.set(photos, { svgOrigin: '1480 1080' });   // zoom from the photo's bottom centre (set once, before any scale)
    gsap.set(photos.slice(1), { autoAlpha: 0 });
    gsap.set(wave, { fill: fills[0] });

    // Programme 1's figures count up once as the section arrives
    countersOf(scenes[0]).forEach((c) => c.show(0));
    const firstCount = gsap.timeline({ paused: true });
    countersOf(scenes[0]).forEach((c, k) => firstCount.add(countUp(c, 1.4), k * 0.12));
    ScrollTrigger.create({ trigger: glance, start: 'top 60%', once: true, onEnter: () => firstCount.play() });

    // The story timeline: a hold on each programme (where scrolling snaps), a choreographed change between them
    const HOLD = 0.6;
    const tl = gsap.timeline({ paused: true, defaults: { ease: 'power2.inOut' } });
    tl.addLabel('p0', 0).to({}, { duration: HOLD });
    for (let i = 1; i < scenes.length; i++) {
      const t = tl.duration();
      const out = scenes[i - 1];
      const inc = scenes[i];
      tl.to(out.querySelector('.glance__name'), { autoAlpha: 0, y: -32, duration: 0.3, ease: 'power2.in' }, t)
        .to(out.querySelectorAll('.glance__figures li'), { autoAlpha: 0, y: -20, duration: 0.25, stagger: 0.05, ease: 'power2.in' }, t + 0.05)
        .to(wave, { fill: fills[i], duration: 0.7 }, t + 0.15)
        .to(photos[i - 1], { autoAlpha: 0, duration: 0.3 }, t + 0.3)
        .fromTo(photos[i], { autoAlpha: 0, scale: 1.08 },
          { autoAlpha: 1, scale: 1, duration: 0.5, ease: 'power2.out', immediateRender: false }, t + 0.3)
        .fromTo(inc.querySelector('.glance__name'), { autoAlpha: 0, y: 32 },
          { autoAlpha: 1, y: 0, duration: 0.35, ease: 'power3.out', immediateRender: false }, t + 0.45)
        .fromTo(inc.querySelectorAll('.glance__figures li'), { autoAlpha: 0, y: 24 },
          { autoAlpha: 1, y: 0, duration: 0.3, stagger: 0.05, ease: 'power3.out', immediateRender: false }, t + 0.52);
      countersOf(inc).forEach((c, k) => tl.add(countUp(c, 0.3), t + 0.52 + k * 0.05));
      tl.addLabel('p' + i, t + 1)
        .to({}, { duration: HOLD }, t + 1);
    }
    // Outro: a short pause on Edraak, then the pin releases
    const tOut = tl.duration();
    tl.to({}, { duration: 0.4 }, tOut).addLabel('end', tOut + 0.4);

    // Progress bars: which programme is showing (switches halfway through each change)
    let current = -1;
    const setStep = (i) => {
      if (i === current) return;
      current = i;
      steps.forEach((b, k) => (k === i ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')));
    };
    const activeAt = (time) => {
      let i = 0;
      for (let k = 1; k < scenes.length; k++) if (time >= tl.labels['p' + k] - 0.5) i = k;
      return i;
    };
    setStep(0);

    const st = ScrollTrigger.create({
      trigger: stage,
      start: 'top top',
      end: () => '+=' + Math.round(tl.duration() * window.innerHeight * 0.75),
      pin: true,
      scrub: 0.6,
      animation: tl,
      invalidateOnRefresh: true,
      snap: { snapTo: 'labelsDirectional', duration: { min: 0.25, max: 0.7 }, delay: 0.1, ease: 'power1.inOut' },
      onUpdate: (self) => setStep(activeAt(self.progress * tl.duration())),
    });

    // Clicking a bar scrolls to that programme
    const goTo = steps.map((btn, i) => {
      const go = () => {
        const y = st.start + (st.end - st.start) * (tl.labels['p' + i] / tl.duration());
        gsap.to(window, { scrollTo: y, duration: 1.2, ease: 'power2.inOut', overwrite: 'auto' });
      };
      btn.addEventListener('click', go);
      return go;
    });

    return () => {
      steps.forEach((b, i) => { b.removeEventListener('click', goTo[i]); b.removeAttribute('aria-current'); });
      counters.forEach((c) => c.el.remove());
      glance.classList.remove('is-story');
    };
  }

  // ---------- From evidence to impact: horizontal scroll story (motion on only) ----------
  // The stage is pinned; scrolling slides the three scenes (vision, mission, values) from right to left,
  // snapping to each, while the stage colour blends to the next scene's colour. Each incoming scene's title
  // and description arrive a little behind it. The chapter rail fills with progress. Then the pin releases.
  // RTL: the track moves the other way (untested in Arabic).
  function buildEvidenceStory() {
    const section = document.querySelector('.evidence');
    if (!section) return () => {};
    const stage = section.querySelector('.evidence__stage');
    const track = section.querySelector('.evidence__track');
    const panels = gsap.utils.toArray('.evidence__panel', section);
    const chapters = gsap.utils.toArray('.evidence__chapter', section);
    const fill = section.querySelector('.evidence__rail-fill');
    const dir = document.documentElement.dir === 'rtl' ? 1 : -1;
    const root = getComputedStyle(document.documentElement);
    const colours = ['--info-teal', '--info-slate', '--info-salmon'].map((v) => root.getPropertyValue(v).trim());

    section.classList.add('is-story');
    gsap.set(stage, { backgroundColor: colours[0] });
    gsap.set(fill, { scaleX: 1 / panels.length });   // one third per scene

    const HOLD = 0.35;
    const tl = gsap.timeline({ paused: true, defaults: { ease: 'power2.inOut' } });
    tl.addLabel('v0', 0).to({}, { duration: HOLD });
    for (let i = 1; i < panels.length; i++) {
      const t = tl.duration();
      const outgoing = panels[i - 1].querySelectorAll('.evidence__heading, .evidence__text');
      const incoming = panels[i].querySelectorAll('.evidence__heading, .evidence__text');
      tl.to(track, { xPercent: dir * (100 / panels.length) * i, duration: 1 }, t)
        .to(stage, { backgroundColor: colours[i], duration: 0.8, ease: 'none' }, t + 0.1)
        .to(fill, { scaleX: (i + 1) / panels.length, duration: 1 }, t)
        .to(outgoing, { autoAlpha: 0, duration: 0.4, stagger: 0.05, ease: 'power2.in' }, t)
        .fromTo(incoming, { x: () => -dir * 0.12 * window.innerWidth, autoAlpha: 0 },
          { x: 0, autoAlpha: 1, duration: 0.8, stagger: 0.1, ease: 'power3.out', immediateRender: false }, t + 0.3)
        .addLabel('v' + i, t + 1.2)
        .to({}, { duration: HOLD }, t + 1.2);
    }
    tl.addLabel('end');   // lets the snap release past the last scene


    let current = -1;
    const setChapter = (i) => {
      if (i === current) return;
      current = i;
      chapters.forEach((c, k) => (k === i ? c.setAttribute('aria-current', 'true') : c.removeAttribute('aria-current')));
    };
    const activeAt = (time) => {
      let i = 0;
      for (let k = 1; k < panels.length; k++) if (time >= tl.labels['v' + k] - 0.6) i = k;
      return i;
    };
    setChapter(0);

    const st = ScrollTrigger.create({
      trigger: stage,
      start: 'top top',
      end: () => '+=' + Math.round(tl.duration() * window.innerHeight * 0.8),
      pin: true,
      scrub: 0.6,
      animation: tl,
      invalidateOnRefresh: true,
      snap: { snapTo: 'labelsDirectional', duration: { min: 0.25, max: 0.7 }, delay: 0.1, ease: 'power1.inOut' },
      onUpdate: (self) => setChapter(activeAt(self.progress * tl.duration())),
    });

    // Clicking a chapter scrolls to that scene
    const goTo = chapters.map((btn, i) => {
      const go = () => {
        const y = st.start + (st.end - st.start) * (tl.labels['v' + i] / tl.duration());
        gsap.to(window, { scrollTo: y, duration: 1, ease: 'power2.inOut', overwrite: 'auto' });
      };
      btn.addEventListener('click', go);
      return go;
    });

    return () => {
      chapters.forEach((c, i) => { c.removeEventListener('click', goTo[i]); c.removeAttribute('aria-current'); });
      section.classList.remove('is-story');
    };
  }

  // ---------- Our approach: sequential row reveals (motion on only) ----------
  // Normal scrolling. The title and intro rise in once; then each of the seven rows reveals with the scroll.
  // Reduced motion / no JS: everything simply shows.
  function buildApproachReveals() {
    const section = document.querySelector('.approach');
    if (!section) return;
    const dir = document.documentElement.dir === 'rtl' ? -1 : 1;

    gsap.timeline({ scrollTrigger: { trigger: section, start: 'top 70%', once: true }, defaults: { ease: 'power3.out' } })
      .fromTo(section.querySelectorAll('.approach__title span'), { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: 0.8, stagger: 0.1 }, 0)
      .fromTo(section.querySelector('.approach__lead'), { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.8 }, 0.25);

    // Each row follows the scroll (scrubbed, so scrolling up plays it back exactly; nothing replays or flickers).
    // The same window for every row: from when the row's top passes 88% of the screen height to when it reaches 55%,
    // so each stage is fully shown while it is still in the lower half of the screen. One connected movement:
    // the number rises a short way while a clip uncovers it from the bottom; the title follows (+0.15),
    // then the description (+0.3); the divider draws across meanwhile. Transforms, opacity and clip only: no layout shifts.
    gsap.utils.toArray('.approach__row', section).forEach((row) => {
      gsap.timeline({
        scrollTrigger: { trigger: row, start: 'top 88%', end: 'top 55%', scrub: 0.4 },
        defaults: { ease: 'power1.out' },
      })
        .fromTo(row.querySelector('.approach__rule'), { scaleX: 0 }, { scaleX: 1, duration: 1.1, ease: 'power1.inOut' }, 0)
        .fromTo(row.querySelector('.approach__num span'),
          { yPercent: 35, autoAlpha: 0, clipPath: 'inset(100% 0% 0% 0%)' },
          { yPercent: 0, autoAlpha: 1, clipPath: 'inset(0% 0% 0% 0%)', duration: 1 }, 0)
        .fromTo(row.querySelector('.approach__heading'), { autoAlpha: 0, x: -24 * dir }, { autoAlpha: 1, x: 0, duration: 0.8 }, 0.15);
    });
  }

  // ---------- Bridging the implementation gap: reading reveal (motion on only) ----------
  // Normal scrolling (no pin, no sticky title: owner's decision). The title's lines rise out of masks once. Each
  // row draws its rule and slides its pink heading in from the reading side, once. The text: every paragraph is
  // split into lines (never characters, so Arabic works later), and EACH LINE brightens on its own from 0.2 to 1,
  // tied to the scroll, while it moves from 92% to 72% of the screen height. So the line you are reading (upper
  // two thirds) is always fully dark, and only the lines just entering at the bottom are still faint.
  // Scrolling up dims them again. Opacity only: the text never moves.
  function buildBridgeReveals() {
    const section = document.querySelector('.bridge');
    if (!section) return () => {};
    const dir = document.documentElement.dir === 'rtl' ? -1 : 1;

    const titleSplit = SplitText.create('.bridge__title > span', {
      type: 'lines',
      mask: 'lines',
      aria: 'none',       // <h2 class="bridge__title"> carries aria-label
      autoSplit: true,
      onSplit(self) {
        return gsap.fromTo(self.lines,
          { yPercent: 108 },
          {
            yPercent: 0, duration: 0.9, stagger: 0.1, ease: 'power3.out',
            scrollTrigger: { trigger: section, start: 'top 72%', once: true },
          });
      },
    });

    gsap.utils.toArray('.bridge__row', section).forEach((row) => {
      const rule = row.querySelector(':scope > .bridge__rule');
      const heading = row.querySelector('.bridge__heading');
      const tl = gsap.timeline({
        scrollTrigger: { trigger: row, start: 'top 82%', once: true },
        defaults: { ease: 'power3.out' },
      });
      if (rule) tl.fromTo(rule, { scaleX: 0 }, { scaleX: 1, duration: 0.9, ease: 'power2.inOut' }, 0);
      if (heading) tl.fromTo(heading, { autoAlpha: 0, x: -28 * dir }, { autoAlpha: 1, x: 0, duration: 0.75 }, 0.08);
    });

    const textCleanup = readingReveal(gsap.utils.toArray('.bridge__body p', section));
    return () => { textCleanup(); titleSplit.revert(); };
  }

  // Reading reveal, shared by the chapters ("Bridging", "Starting early – Iqrali"): every paragraph is split into
  // lines (never characters) and each line brightens from 0.2 to 1 while it moves from 92% to 72% of the screen
  // height. One independent scrubbed tween per line (never scrollTriggers inside a timeline). When SplitText
  // re-splits (font load, resize) the old tweens and their triggers are killed first, then rebuilt.
  function readingReveal(paragraphs) {
    const lineTweens = [];
    const killLineTweens = (list) => list.splice(0).forEach((t) => { t.scrollTrigger?.kill(); t.kill(); });
    const splits = paragraphs.map((p) => {
      const mine = [];
      return SplitText.create(p, {
        type: 'lines',
        autoSplit: true,
        onSplit(self) {
          killLineTweens(mine);
          self.lines.forEach((line) => {
            const t = gsap.fromTo(line, { opacity: 0.2 }, {
              opacity: 1, ease: 'none',
              scrollTrigger: { trigger: line, start: 'top 92%', end: 'top 72%', scrub: 0.3 },
            });
            mine.push(t); lineTweens.push(t);
          });
        },
      });
    });
    return () => { killLineTweens(lineTweens); splits.forEach((s) => s.revert()); };
  }

  // ---------- Testimonials: the shared voice card (.voice), one behaviour everywhere (owner, 2026-12-16) ----------
  // Call at the START of each section's build (page order: a carousel's pin must exist before the triggers below
  // it). Every card: its content (mark, label, quote, stepper) fades up 24px once at "top 85%"; the card itself and
  // its pinned box are never animated. A card with more than one item also becomes a scroll carousel: it pins
  // (centred, or at the top if taller than the screen) for 0.8 screens per change, scrub 0.6, snapping to each
  // item; the old quote fades out moving up, the new one fades in from below; the stepper follows and jumps on
  // click. Vertical motion only, so it reads the same in RTL.
  function buildVoices(section) {
    const cleanups = [];
    gsap.utils.toArray('.voice', section).forEach((card) => {
      const items = gsap.utils.toArray('.voice__item', card);
      if (items.length > 1) {
        card.classList.add('is-story');
        const steps = gsap.utils.toArray('.voice__step', card);
        let current = -1;
        const setStep = (i) => {
          if (i === current) return;
          current = i;
          steps.forEach((b, k) => (k === i ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')));
        };
        const last = items.length - 1;
        // .voice--turn: the card ends its section (READ), so the carousel holds one extra screen after the last
        // quote while the next section slides up over it (the page turn; see buildReadReveals' caller).
        const turn = card.classList.contains('voice--turn');
        const tl = gsap.timeline({
          defaults: { ease: 'power2.inOut' },
          scrollTrigger: {
            trigger: card,
            start: () => (card.offsetHeight > window.innerHeight ? 'top top' : 'center center'),
            end: () => '+=' + (last * 0.8 + (turn ? 1 : 0)) * window.innerHeight,
            pin: true,
            scrub: 0.6,
            snap: { snapTo: 'labelsDirectional', duration: { min: 0.2, max: 0.6 }, ease: 'power1.inOut' },
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              const lastAt = tl.labels['c' + last];
              setStep(Math.round(Math.min(self.progress * tl.duration(), lastAt) / lastAt * last));
            },
          },
        });
        tl.addLabel('c0');
        items.forEach((item, i) => {
          if (!i) return;
          tl.to(items[i - 1], { autoAlpha: 0, y: -24, duration: 1 })
            .fromTo(item, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 1 }, '<0.25')
            .addLabel('c' + i);
        });
        if (turn) tl.to({}, { duration: tl.duration() / (last * 0.8) }).addLabel('end');   // one screen of hold
        setStep(0);
        const onClick = steps.map((b, k) => {
          const fn = () => {
            const st = tl.scrollTrigger;
            const y = st.start + (st.end - st.start) * (tl.labels['c' + k] / tl.duration());
            gsap.to(window, { scrollTo: y, duration: 0.8, ease: 'power2.inOut', overwrite: 'auto' });
          };
          b.addEventListener('click', fn);
          return fn;
        });
        cleanups.push(() => {
          card.classList.remove('is-story');
          steps.forEach((b, k) => b.removeEventListener('click', onClick[k]));
        });
      }
      const parts = card.querySelectorAll(':scope > .voice__mark, :scope > .voice__label, :scope > .voice__deck, :scope.is-story > .voice__steps');
      gsap.fromTo(parts, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.08, ease: 'power2.out',
        scrollTrigger: { trigger: card, start: 'top 85%', once: true } });
    });
    return () => cleanups.forEach((f) => f());
  }

  // ---------- Starting early – Iqrali: chapter reveals (motion on only) ----------
  // Normal scrolling, like "Bridging": the title's lines rise out of masks once; each row draws its rule and slides
  // its heading in from the reading side, once; the text uses the shared reading reveal. The 63% / 21% bars grow
  // from zero once (the numbers are text and never move); each row of figures fades up once.
  function buildIqraliReveals() {
    const section = document.querySelector('.iqrali');
    if (!section) return () => {};
    const voiceCleanup = buildVoices(section);   // testimonial card (shared; first, page order)
    const dir = document.documentElement.dir === 'rtl' ? -1 : 1;

    // The Iqrali logo sits under the "Iqrali (Read to Me)" text: it fades up when it arrives.
    section.querySelectorAll('.iqrali__logo').forEach((logo) => gsap.fromTo(logo, { autoAlpha: 0, y: 16 },
      { autoAlpha: 1, y: 0, duration: 0.6, ease: 'power2.out', scrollTrigger: { trigger: logo, start: 'top 90%', once: true } }));
    const titleSplit = SplitText.create('.iqrali__title > span', {
      type: 'lines',
      mask: 'lines',
      aria: 'none',       // <h2 class="iqrali__title"> carries aria-label
      autoSplit: true,
      onSplit(self) {
        return gsap.fromTo(self.lines,
          { yPercent: 108 },
          {
            yPercent: 0, duration: 0.9, stagger: 0.1, delay: 0.1, ease: 'power3.out',
            scrollTrigger: { trigger: section, start: 'top 72%', once: true },
          });
      },
    });

    gsap.utils.toArray('.iqrali__row', section).forEach((row) => {
      const rule = row.querySelector(':scope > .iqrali__rule');
      const heading = row.querySelector(':scope > .iqrali__heading');
      const tl = gsap.timeline({
        scrollTrigger: { trigger: row, start: 'top 82%', once: true },
        defaults: { ease: 'power3.out' },
      });
      if (rule) tl.fromTo(rule, { scaleX: 0 }, { scaleX: 1, duration: 0.9, ease: 'power2.inOut' }, 0);
      if (heading) tl.fromTo(heading, { autoAlpha: 0, x: -28 * dir }, { autoAlpha: 1, x: 0, duration: 0.75 }, 0.08);
      // The HundrED badge sits under the text, far below the row's top: it fades up when it arrives.
      const badge = row.querySelector('.iqrali__badge');
      if (badge) gsap.fromTo(badge, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.7, ease: 'power2.out',
        scrollTrigger: { trigger: badge, start: 'top 90%', once: true } });
    });

    // Numbers count up from 0 to the real figure (makeCounter), in step with their bar or their fade-up.
    const counterCleanups = [];
    const counter = (wrap) => { const c = makeCounter(wrap); counterCleanups.push(c.cleanup); return c; };

    const bars = section.querySelector('.iqrali__bars');
    if (bars) {
      const tl = gsap.timeline({ scrollTrigger: { trigger: bars, start: 'top 80%', once: true } });
      tl.fromTo(bars.querySelectorAll('.iqrali__bar-fill'), { scaleX: 0 }, { scaleX: 1, duration: 1.2, stagger: 0.15, ease: 'power2.out' }, 0);
      bars.querySelectorAll('.countup').forEach((w, k) => tl.add(counter(w).tween(1.2), k * 0.15));
    }

    gsap.utils.toArray('.iqrali__stats', section).forEach((list) => {
      const tl = gsap.timeline({ scrollTrigger: { trigger: list, start: 'top 85%', once: true } });
      tl.fromTo(list.children, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.1, ease: 'power2.out' }, 0);
      list.querySelectorAll('.countup').forEach((w, k) => tl.add(counter(w).tween(1.6), k * 0.1));
    });

    const textCleanup = readingReveal(gsap.utils.toArray('.iqrali__body > p', section));
    return () => { voiceCleanup(); textCleanup(); titleSplit.revert(); counterCleanups.forEach((f) => f()); };
  }

  // ---------- Parent Education Program: chapter reveals (motion on only) ----------
  // Same language as Iqrali: the title's lines rise out of masks once; the lead fades up once; the two model bars
  // draw from the reading side and their text fades up once; 45,863 and 11% count up with their fade; the body
  // and Ahlam's words use the shared reading reveal.
  function buildParentReveals() {
    const section = document.querySelector('.parent');
    if (!section) return () => {};
    const voiceCleanup = buildVoices(section);   // testimonial card (shared; first, page order)
    const titleSplit = SplitText.create('.parent__title > span', {
      type: 'lines',
      mask: 'lines',
      aria: 'none',       // <h2 class="parent__title"> carries aria-label
      autoSplit: true,
      onSplit(self) {
        return gsap.fromTo(self.lines, { yPercent: 108 }, {
          yPercent: 0, duration: 0.9, stagger: 0.1, delay: 0.1, ease: 'power3.out',
          scrollTrigger: { trigger: section, start: 'top 72%', once: true },
        });
      },
    });

    const lead = section.querySelector('.parent__lead');
    if (lead) gsap.fromTo(lead, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.8, ease: 'power2.out',
      scrollTrigger: { trigger: lead, start: 'top 85%', once: true } });

    const models = section.querySelector('.parent__models');
    if (models) {
      const tl = gsap.timeline({ scrollTrigger: { trigger: models, start: 'top 85%', once: true } });
      tl.fromTo(models.querySelectorAll('.parent__model-bar'), { scaleX: 0 }, { scaleX: 1, duration: 0.7, stagger: 0.15, ease: 'power2.inOut' }, 0)
        .fromTo(models.querySelectorAll('.parent__model p'), { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.15, ease: 'power2.out' }, 0.2);
    }

    const counterCleanups = [];
    [section.querySelector('.parent__stats')].forEach((block) => {
      if (!block) return;
      const items = block.matches('ul') ? block.children : [block.querySelector('.parent__stat-num')];
      const tl = gsap.timeline({ scrollTrigger: { trigger: block, start: 'top 85%', once: true } });
      tl.fromTo(items, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.1, ease: 'power2.out' }, 0);
      block.querySelectorAll('.countup').forEach((w, k) => {
        const c = makeCounter(w); counterCleanups.push(c.cleanup);
        tl.add(c.tween(w.dataset.suffix === '%' ? 1.2 : 1.6), k * 0.1);
      });
    });

    const textCleanup = readingReveal(gsap.utils.toArray('.parent__body > p', section));
    return () => { voiceCleanup(); textCleanup(); titleSplit.revert(); counterCleanups.forEach((f) => f()); };
  }

  // ---------- READ: chapter reveals (motion on only) ----------
  // Iqrali's language: title lines rise out of masks once; each row draws its rule and slides its heading in from
  // the reading side, once; the band's label fades up once; every number counts up with its fade-up; paragraphs,
  // captions and all quotes use the shared reading reveal.
  function buildReadReveals() {
    const section = document.querySelector('.read');
    if (!section) return () => {};
    const dir = document.documentElement.dir === 'rtl' ? -1 : 1;
    const voiceCleanup = buildVoices(section);   // first: the carousel pin adds scroll length (page order)

    const titleSplit = SplitText.create('.read__title > span', {
      type: 'lines',
      mask: 'lines',
      aria: 'none',       // <h2 class="read__title"> carries aria-label
      autoSplit: true,
      onSplit(self) {
        return gsap.fromTo(self.lines, { yPercent: 108 }, {
          yPercent: 0, duration: 0.9, stagger: 0.1, delay: 0.1, ease: 'power3.out',
          scrollTrigger: { trigger: section, start: 'top 72%', once: true },
        });
      },
    });

    gsap.utils.toArray('.read__row', section).forEach((row) => {
      const rule = row.querySelector(':scope > .read__rule');
      const heading = row.querySelector(':scope > .read__heading');
      const tl = gsap.timeline({ scrollTrigger: { trigger: row, start: 'top 82%', once: true }, defaults: { ease: 'power3.out' } });
      if (rule) tl.fromTo(rule, { scaleX: 0 }, { scaleX: 1, duration: 0.9, ease: 'power2.inOut' }, 0);
      if (heading) tl.fromTo(heading, { autoAlpha: 0, x: -28 * dir }, { autoAlpha: 1, x: 0, duration: 0.75 }, 0.08);
    });

    const counterCleanups = [];
    [section.querySelector('.read__stats')].forEach((block) => {
      if (!block) return;
      const items = block.matches('ul') ? block.children : [block.querySelector('.read__stat-num')];
      const tl = gsap.timeline({ scrollTrigger: { trigger: block, start: 'top 85%', once: true } });
      tl.fromTo(items, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.1, ease: 'power2.out' }, 0);
      block.querySelectorAll('.countup').forEach((w, k) => {
        const c = makeCounter(w); counterCleanups.push(c.cleanup);
        tl.add(c.tween(w.dataset.decimals ? 1.2 : 1.6), k * 0.1);
      });
    });

    const textCleanup = readingReveal(gsap.utils.toArray('.read__body > p', section));
    return () => { voiceCleanup(); textCleanup(); titleSplit.revert(); counterCleanups.forEach((f) => f()); };
  }

  // ---------- Shared chapters (.ch): Research, Testing what works, Global dialogue, Edraak, Looking ahead ----------
  // One function for every .ch section matching `selector`, in page order. The Iqrali/READ language: title lines
  // rise out of masks once; rules draw and headings slide in from the reading side once; leads, logo and
  // statements fade up once; short bars draw; figures fade up and count; Edraak's split bar grows with its
  // counts; all running text uses the shared reading reveal.
  function buildChapterReveals(selector) {
    const cleanups = [];
    const dir = document.documentElement.dir === 'rtl' ? -1 : 1;
    const fadeUp = (el, start = 'top 85%') => gsap.fromTo(el, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.8, ease: 'power2.out',
      scrollTrigger: { trigger: el, start, once: true } });

    gsap.utils.toArray(selector).forEach((section) => {
      const titleSplit = SplitText.create(section.querySelectorAll('.ch__title > span'), {
        type: 'lines',
        mask: 'lines',
        aria: 'none',     // the <h2> carries aria-label (or a single plain line)
        autoSplit: true,
        onSplit(self) {
          return gsap.fromTo(self.lines, { yPercent: 108 }, {
            yPercent: 0, duration: 0.9, stagger: 0.1, delay: 0.1, ease: 'power3.out',
            scrollTrigger: { trigger: section, start: 'top 72%', once: true },
          });
        },
      });
      cleanups.push(() => titleSplit.revert());

      section.querySelectorAll('.ch__logo').forEach((el) => fadeUp(el, 'top 90%'));
      section.querySelectorAll('.ch__lead').forEach((el) => fadeUp(el));

      section.querySelectorAll('.ch__row').forEach((row) => {
        const rule = row.querySelector(':scope > .ch__rule');
        const heading = row.querySelector(':scope > .ch__heading');
        if (!rule && !heading) return;
        const tl = gsap.timeline({ scrollTrigger: { trigger: row, start: 'top 85%', once: true }, defaults: { ease: 'power3.out' } });
        if (rule) tl.fromTo(rule, { scaleX: 0 }, { scaleX: 1, duration: 0.9, ease: 'power2.inOut' }, 0);
        if (heading) tl.fromTo(heading, { autoAlpha: 0, x: -28 * dir }, { autoAlpha: 1, x: 0, duration: 0.75 }, 0.08);
      });

      section.querySelectorAll('.ch__pair').forEach((list) => {
        const tl = gsap.timeline({ scrollTrigger: { trigger: list, start: 'top 85%', once: true } });
        tl.fromTo(list.querySelectorAll('.ch__pair-bar'), { scaleX: 0 }, { scaleX: 1, duration: 0.7, stagger: 0.15, ease: 'power2.inOut' }, 0);
        const titles = list.querySelectorAll('.ch__pair-title');
        if (titles.length) tl.fromTo(titles, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.15, ease: 'power2.out' }, 0.2);
      });

      // Figures: each block fades up and its numbers count (decimals 1.2s, whole numbers 1.6s).
      section.querySelectorAll('.ch__stats, .ch__split').forEach((block) => {
        const items = block.matches('.ch__stats') ? block.children : block.querySelectorAll('.ch__split-item');
        const tl = gsap.timeline({ scrollTrigger: { trigger: block, start: 'top 85%', once: true } });
        tl.fromTo(items, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.1, ease: 'power2.out' }, 0);
        const parts = block.querySelectorAll('.ch__split-part');
        if (parts.length) tl.fromTo(parts, { scaleX: 0 }, { scaleX: 1, duration: 1.2, stagger: 0.15, ease: 'power2.out' }, 0);
        block.querySelectorAll('.countup').forEach((w, k) => {
          const c = makeCounter(w); cleanups.push(c.cleanup);
          tl.add(c.tween(w.dataset.decimals ? 1.2 : 1.6), k * 0.1);
        });
      });

      cleanups.push(readingReveal(gsap.utils.toArray('.ch__body > p, .ch__pair-item p', section)));
      if (section.querySelector('.partners__grid')) revealLogoRows(section);   // Partners and Global networks logos

      // "Page turn" (CLAUDE.md "Scroll patterns" 1) for a chapter marked .ch--turn (Global dialogue, owner
      // 2026-12-16): when its bottom reaches the screen's bottom it holds for one screen while the next chapter
      // (z-index 1 in css) slides up over it; its text drifts up 10% of the screen, its artwork settles 6%.
      // Created here, right after this chapter's own triggers and before the next chapter's: page order.
      if (section.classList.contains('ch--turn')) {
        gsap.timeline({
          defaults: { ease: 'none' },
          scrollTrigger: {
            trigger: section, start: 'bottom bottom', end: () => '+=' + window.innerHeight,
            pin: true, pinSpacing: false, scrub: true, invalidateOnRefresh: true,
          },
        })
          .to(section.querySelector('.ch__inner'), { y: () => -0.1 * window.innerHeight, duration: 1 }, 0)
          .to(section.querySelectorAll('.ch__art'), { y: () => 0.06 * window.innerHeight, duration: 1 }, 0);
      }

      // A chapter divider right after this chapter (Evidence after Research, owner 2026-12-17) slides up over it
      // during the page turn above; its own pin is created here, before the next chapter's triggers: page order.
      const after = (section.parentElement.classList.contains('pin-spacer') ? section.parentElement : section).nextElementSibling;   // a pinned chapter sits in GSAP's pin-spacer
      if (after && after.classList.contains('chapter')) cleanups.push(chapterDivider(after));
    });
    return () => cleanups.forEach((f) => f());
  }

  // ---------- Chapter divider (owner's concept, 2026-12-17), shared by Education and Literacy ----------
  // As the divider arrives (top 45%, once): the photo settles from a slight zoom, the name rises out of its mask,
  // the wave and dots rise into place. Then it pins for 1.6 screens: 0.6 of hold, then 1 screen in which the next
  // section slides up over it (that section starts one screen higher: negative margin, set here before every
  // refresh) while the name drifts up 10% and the photo settles 6%. One pin only: the next section overlaps by
  // margin, the Queen's method (never pin an element twice). Returns a cleanup for the matchMedia revert.
  function chapterDivider(divider) {
    if (!divider) return () => {};
    const H = () => window.innerHeight;
    const next = divider.nextElementSibling;
    const overlap = () => gsap.set(next, { marginTop: -H() });
    ScrollTrigger.addEventListener('refreshInit', overlap);
    overlap();

    const enter = { trigger: divider, start: 'top 45%', once: true };
    gsap.fromTo(divider.querySelector('.chapter__photo img'), { scale: 1.12 }, { scale: 1, duration: 2, ease: 'power2.out', scrollTrigger: enter });
    gsap.fromTo(divider.querySelector('.chapter__art'), { yPercent: 18 }, { yPercent: 0, duration: 1.3, ease: 'power3.out', delay: 0.35, scrollTrigger: enter });
    gsap.fromTo(divider.querySelector('.chapter__dots'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 1.2, ease: 'power2.out', delay: 0.55, scrollTrigger: enter });
    const split = SplitText.create(divider.querySelectorAll('.chapter__title > span'), {
      type: 'lines',
      mask: 'lines',
      autoSplit: true,
      onSplit(self) {
        return gsap.fromTo(self.lines, { yPercent: 110 },
          { yPercent: 0, duration: 1, stagger: 0.12, ease: 'power4.out', delay: 0.2, scrollTrigger: { ...enter } });
      },
    });
    gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: divider, start: 'top top', end: () => '+=' + Math.round(H() * 1.6),
        pin: true, scrub: true, invalidateOnRefresh: true,
      },
    })
      .to({}, { duration: 0.6 })
      .to(divider.querySelector('.chapter__inner'), { y: () => -0.1 * H(), duration: 1 }, 0.6)
      .to(divider.querySelector('.chapter__photo'), { y: () => 0.06 * H(), duration: 1 }, 0.6);

    return () => {
      ScrollTrigger.removeEventListener('refreshInit', overlap);
      gsap.set(next, { clearProps: 'marginTop' });
      split.revert();
    };
  }

  // ---------- Page turn (CLAUDE.md "Scroll patterns" 1), shared ----------
  // At the end of a section it holds still for one screen while the next section (one level higher in the css
  // "stacking ladder") slides up over it. Underneath, `text` drifts up 10% of the screen and `art` settles 6%.
  // pinSpacing: false adds no scroll length, so nothing below moves. `start` defaults to the section's bottom at
  // the screen's bottom; a section with its own pinned story passes the scroll position where that story ends.
  function pageTurn(section, { text = [], art = [], start = 'bottom bottom' } = {}) {
    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: section, start,
        end: typeof start === 'function' ? () => start() + window.innerHeight : () => '+=' + window.innerHeight,
        pin: true, pinSpacing: false, scrub: true, invalidateOnRefresh: true,
      },
    });
    const t = gsap.utils.toArray(text, section), a = gsap.utils.toArray(art, section);
    if (t.length) tl.to(t, { y: () => -0.1 * window.innerHeight, duration: 1 }, 0);
    if (a.length) tl.to(a, { y: () => 0.06 * window.innerHeight, duration: 1 }, 0);
    if (!t.length && !a.length) tl.to({}, { duration: 1 });   // hold only
    return tl;
  }

  // Count-up for any <span class="countup" data-value="42620" [data-prefix] [data-suffix] [data-decimals]><bdi>42,620</bdi></span>.
  // Adds an aria-hidden copy that shows the counting value; the real number underneath turns transparent (CSS
  // .is-counting) but stays readable by screen readers and keeps the width steady. tween(d) counts 0 → value.
  // cleanup() removes the copy, so reduced motion shows the plain number again.
  function makeCounter(wrap) {
    const el = document.createElement('bdi');
    el.className = 'countup__now';
    el.setAttribute('aria-hidden', 'true');
    wrap.append(el);
    wrap.classList.add('is-counting');
    const { prefix = '', suffix = '' } = wrap.dataset;
    const value = +wrap.dataset.value;
    const o = { v: 0 };
    const decimals = +(wrap.dataset.decimals || 0);      // e.g. 2.3: data-decimals="1"
    const fmt = decimals ? new Intl.NumberFormat('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) : countFormat;
    const show = () => { el.textContent = prefix + fmt.format(decimals ? o.v : Math.round(o.v)) + suffix; };
    show();
    return {
      tween: (duration) => gsap.to(o, { v: value, duration, ease: 'power2.out', onUpdate: show }),
      cleanup: () => { el.remove(); wrap.classList.remove('is-counting'); },
    };
  }

  // ---------- Logo grids (Partners and affiliates, Global networks: both .ch chapters) ----------
  // Logo grids (Partners chapter, Global networks): each row of logos rises 24px and fades in once, row by row
  // as laid out now. What's inside each cell animates, never the cell.
  function revealLogoRows(section) {
    const rows = new Map();
    gsap.utils.toArray('.partners__cell', section).forEach((cell) => {
      const top = cell.offsetTop;
      if (!rows.has(top)) rows.set(top, []);
      rows.get(top).push(cell);
    });
    [...rows.values()].forEach((cells, k) => {
      gsap.fromTo(cells.map((c) => c.firstElementChild), { autoAlpha: 0, y: 24 }, {
        autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.08, ease: 'power2.out', delay: 0.15 + Math.min(k, 1) * 0.15,
        scrollTrigger: { trigger: cells[0], start: 'top 85%', once: true },
      });
    });
  }

  const mm = gsap.matchMedia();
  mm.add(
    {
      // Scroll stories need room: on short screens (landscape phones, under 560px of visible height) the pinned
      // stages can't fit, so they get the static stacked layout, the same as reduced motion (adapt, 2026-12-17).
      motionOK: '(prefers-reduced-motion: no-preference) and (min-height: 560px)',
      reduce: '(prefers-reduced-motion: reduce), (max-height: 559.98px)',
    },
    (ctx) => {
      const { motionOK } = ctx.conditions;

      // Reduced motion: no movement, just show the final state.
      if (!motionOK) {
        gsap.set('[data-reveal]', { autoAlpha: 1 });
        return;
      }

      // Reading room before the page turns (css .has-turns): set before any trigger measures the page.
      document.documentElement.classList.add('has-turns');

      // Hero load sequence: title lines rise out of their masks,
      // then the cover art lifts into place, then the scroll cue appears.
      const intro = gsap.timeline({ paused: true, defaults: { ease: 'power3.out' } });

      const split = SplitText.create('.hero__title > span', {
        type: 'lines',
        mask: 'lines',
        aria: 'none',        // the <h1> carries aria-label="Impact Report 2026"
        autoSplit: true,     // re-split once Poppins loads
        onSplit(self) {
          gsap.set('.hero__title', { autoAlpha: 1 });
          return gsap.fromTo(self.lines,
            { yPercent: 110 },
            { yPercent: 0, duration: 1, stagger: 0.12, ease: 'power4.out', delay: 0.15 });
        },
      });

      intro
        .fromTo('.hero__art', { autoAlpha: 0, y: 60 }, { autoAlpha: 1, y: 0, duration: 1.4 }, 0.55)
        .fromTo('.scroll-cue', { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.6, ease: 'power2.out' }, '-=0.7')
        .play();

      // Decorative lines, everywhere: every .deco-line drifts gently up and down forever,
      // each at its own pace so lines never move in step (the hero's original motion).
      // Each section's lines pause while that section is off screen.
      // New sections need nothing here: just give their line paths/groups class="deco-line".
      const DRIFT = [
        { y: 14, duration: 5.2 },
        { y: 10, duration: 4.1 },
        { y: 12, duration: 6.3 },
      ];
      gsap.utils.toArray('section').forEach((section) => {
        const lines = section.querySelectorAll('.deco-line');
        if (!lines.length) return;
        const tweens = [...lines].map((line, i) => {
          const { y, duration } = DRIFT[i % DRIFT.length];
          return gsap.fromTo(line,
            { y: -y },
            { y, duration, ease: 'sine.inOut', repeat: -1, yoyo: true, delay: i * 0.4, paused: true });
        });
        ScrollTrigger.create({
          trigger: section,
          start: 'top bottom',
          end: 'bottom top',
          refreshPriority: -1,   // measured after every pin, so the pins' extra scroll length is counted
          onToggle: (self) => tweens.forEach((t) => (self.isActive ? t.resume() : t.pause())),
        });
      });

      // Transition: cover → Queen's message (follows the scroll). The header scrolls away,
      // then the cover holds still while the next section slides up over it.
      // The cover recedes gently underneath: the title drifts up a little, the art settles,
      // the scroll cue fades. Linear and subtle, so it reads as one calm page turn.
      const hero = document.querySelector('.hero');
      gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: hero,
          start: 'top top',
          end: () => '+=' + hero.offsetHeight,
          pin: true,
          pinSpacing: false,      // the next section scrolls over the pinned cover
          scrub: true,
          invalidateOnRefresh: true,
        },
      })
        .fromTo('.scroll-cue', { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.2, immediateRender: false }, 0)
        .to('.hero__inner', { y: () => -0.15 * hero.offsetHeight, duration: 1 }, 0)
        // inner layers, not .hero__art itself (the load intro animates that one)
        .to(['.hero__lines', '.hero__art picture'], { y: () => 0.06 * hero.offsetHeight, duration: 1 }, 0);

      // Queen's message (owner's brief "Refine the Queen's Message Section", 2026-12-16).
      // 1) As the section slides up over the cover, the card fades up once (the photo and the background shapes
      //    never move: owner's decision).
      // 2) Then the section pins while the quote reveals word by word with the scroll: each word fades in from
      //    0 to full, in reading order; the name fades in after the last word; a short hold; then the pin
      //    releases and the page scrolls on to the CEO letter. Words, never characters (Arabic later).
      // The pin starts where the cover's page turn ends (the Queen's top at the top of the screen). If the
      // section is taller than the screen (phones), it pins when its bottom arrives, so the card is in view.
      // The pin is created once, in page order; a re-split (font load, resize) only rebuilds the timeline's tweens.
      const queen = document.querySelector('.queen');
      gsap.fromTo('.queen__card', { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.8, ease: 'power2.out',
        scrollTrigger: { trigger: queen, start: 'top 55%', once: true } });

      const queenTl = gsap.timeline({
        scrollTrigger: {
          trigger: queen,
          start: () => (queen.offsetHeight > window.innerHeight + 1 ? 'bottom bottom' : 'top top'),
          end: () => '+=' + Math.round(window.innerHeight * 2.3),   // 1.3 screens of reveal + 1 screen of page turn
          pin: true,
          scrub: 0.5,
          invalidateOnRefresh: true,
        },
      });
      const quoteSplit = SplitText.create('.queen__quote p', {
        type: 'lines, words',
        aria: 'none',        // words stay in the DOM in order, so screen readers still read the quote
        autoSplit: true,
        onSplit(self) {
          const p = queenTl.scrollTrigger ? queenTl.scrollTrigger.progress : 0;
          queenTl.clear();
          const n = self.words.length;
          const READ = 2;      // the words take 2 time units; each word brightens over 0.35
          queenTl
            .fromTo(self.words, { opacity: 0 }, { opacity: 1, duration: 0.35, ease: 'none', stagger: (READ - 0.35) / Math.max(n - 1, 1) }, 0)
            .fromTo('.queen__name', { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power2.out' }, READ + 0.05)
            .to({}, { duration: 0.35 });          // short hold
          // Page turn (owner, 2026-12-17): the last of the 2.3 screens, the section stays pinned while the CEO
          // letter slides up over it (it starts one screen higher: negative margin, below). Nothing moves
          // underneath: the photo and the shapes never move (owner's decision).
          queenTl.to({}, { duration: queenTl.duration() / 1.3 });
          queenTl.progress(p);
        },
      });

      // Queen's message -> CEO letter page turn (owner, 2026-12-17). Not a second pin on .queen (pinning the same
      // element twice made later triggers lose the reveal's 1.3-screen spacing): the reveal pin is one screen
      // longer instead, and the CEO letter starts one screen higher, so it scrolls up over the pinned section
      // during that last screen. Set before every refresh, so it follows the window height.
      // Since 2026-12-17 the Education chapter divider sits between them: the divider takes this role (it starts one
      // screen higher); chapterDivider() then does the same for the CEO letter over the divider's own pin.
      const divider = document.querySelector('.chapter--education');
      const ceoOverlap = () => gsap.set(divider || '.ceo', { marginTop: -window.innerHeight });
      ScrollTrigger.addEventListener('refreshInit', ceoOverlap);
      ceoOverlap();

      // Chapter divider: Education (CLAUDE.md "Chapter dividers"): slides over the held Queen (negative margin, above).
      const educationCleanup = chapterDivider(divider);

      // Transition: CEO letter → 2026 at a glance (follows the scroll), the same calm page turn as the cover.
      // When the letter's end is on screen (signature 64px above the bottom), the section holds still for one
      // screen while "At a glance" (z-index 1) slides up over it. Underneath, the letter drifts up a little and
      // the portrait settles. pinSpacing: false adds no scroll length, so every position below stays the same:
      // the glance pin starts exactly where this one ends.
      const ceo = document.querySelector('.ceo');
      gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: ceo,
          start: 'bottom bottom',
          end: () => '+=' + window.innerHeight,
          pin: true,
          pinSpacing: false,      // the next section scrolls over the pinned letter
          scrub: true,
          invalidateOnRefresh: true,
        },
      })
        .to('.ceo__inner', { y: () => -0.1 * window.innerHeight, duration: 1 }, 0)
        .to('.ceo__art', { y: () => 0.06 * window.innerHeight, duration: 1 }, 0);

      const glanceCleanup = buildGlanceStory();
      const evidenceCleanup = buildEvidenceStory();   // after the glance pin: page order

      // Transition: From evidence to impact → Our approach (follows the scroll), the same calm page turn as the
      // cover and the CEO letter. When the horizontal story has released (its last scene filling the screen), the
      // section holds still for one screen while "Our approach" (z-index 1) slides up over it; underneath, the
      // headline, scene and chapter rail drift up a little. pinSpacing: false adds no scroll length.
      const evidence = document.querySelector('.evidence.is-story');
      if (evidence) {
        gsap.timeline({
          defaults: { ease: 'none' },
          scrollTrigger: {
            trigger: evidence,
            start: 'bottom bottom',
            end: () => '+=' + window.innerHeight,
            pin: true,
            pinSpacing: false,      // the next section scrolls over the pinned scene
            scrub: true,
            invalidateOnRefresh: true,
          },
        })
          .to(evidence.querySelectorAll('.evidence__title, .evidence__window, .evidence__rail'),
            { y: () => -0.1 * window.innerHeight, duration: 1 }, 0);
      }
      buildApproachReveals();                         // after the evidence pin: page order

      // Transition: Our approach → Bridging the implementation gap, the same calm page turn. When the section's
      // bottom (the sand artwork) reaches the screen's bottom, it holds still for one screen while "Bridging"
      // (z-index 2) slides up over it; underneath, the text drifts up a little and the artwork settles.
      // pinSpacing: false adds no scroll length.
      const approach = document.querySelector('.approach');
      if (approach) {
        gsap.timeline({
          defaults: { ease: 'none' },
          scrollTrigger: {
            trigger: approach,
            start: 'bottom bottom',
            end: () => '+=' + window.innerHeight,
            pin: true,
            pinSpacing: false,      // the next section scrolls over the pinned one
            scrub: true,
            invalidateOnRefresh: true,
          },
        })
          .to(approach.querySelectorAll('.approach__title, .approach__lead, .approach__steps'),
            { y: () => -0.1 * window.innerHeight, duration: 1 }, 0)
          .to(approach.querySelector('.approach__art'), { y: () => 0.06 * window.innerHeight, duration: 1 }, 0);
      }
      const bridgeCleanup = buildBridgeReveals();     // after Our approach: page order
      pageTurn(document.querySelector('.bridge'), { text: '.bridge__inner', art: '.bridge__lines' });   // -> Iqrali
      const iqraliCleanup = buildIqraliReveals();     // after Bridging: page order

      // Iqrali -> Parent Education "page turn" (owner, 2026-12-16), the same recipe as the approach turn:
      // when Iqrali's bottom reaches the screen's bottom it holds for one screen while .parent (z-index 1)
      // slides up over it; underneath, its content drifts up 10% of the screen. pinSpacing: false adds no length.
      const iqrali = document.querySelector('.iqrali');
      if (iqrali) {
        gsap.timeline({
          defaults: { ease: 'none' },
          scrollTrigger: {
            trigger: iqrali,
            start: 'bottom bottom',
            end: () => '+=' + window.innerHeight,
            pin: true,
            pinSpacing: false,
            scrub: true,
            invalidateOnRefresh: true,
          },
        }).to('.iqrali__inner', { y: () => -0.1 * window.innerHeight, duration: 1 }, 0);
      }

      const parentCleanup = buildParentReveals();     // after Iqrali: page order
      pageTurn(document.querySelector('.parent'), { text: '.parent__inner' });   // -> READ
      const readCleanup = buildReadReveals();         // after Parent Education: page order
      // READ -> Research page turn. READ can't be pinned: it holds the testimonial carousel's pin, and GSAP doesn't
      // support a pin inside a pinned section (READ's height froze without the carousel's scroll length). So the
      // carousel (.voice--turn) holds one extra screen after its last quote, and Research starts that much higher
      // (negative margin): it slides up over the still card and READ's plain background. B = how far READ's
      // bottom is from the screen's top when the carousel releases. Set before every refresh.
      const readCard = document.querySelector('.read .voice--turn.is-story');
      // Since 2026-12-17 the Literacy chapter divider sits between them: it takes Research's place here (it slides
      // over the still card), and chapterDivider() gives Research the same over the divider's own pin.
      const research = document.querySelector('.chapter--literacy') || document.querySelector('#research-and-evidence');
      const researchOverlap = () => {
        if (!readCard || !research) return;
        const read = readCard.closest('.read'), H = window.innerHeight, h = readCard.offsetHeight;
        const slot = readCard.parentElement.classList.contains('pin-spacer') ? readCard.parentElement : readCard;
        const below = read.getBoundingClientRect().bottom - slot.getBoundingClientRect().bottom;
        gsap.set(research, { marginTop: -((h > H ? h : (H + h) / 2) + below) });
      };
      ScrollTrigger.addEventListener('refreshInit', researchOverlap);
      researchOverlap();
      const literacyDividerCleanup = chapterDivider(document.querySelector('.chapter--literacy'));   // -> Research (page order)
      const chapterCleanup = buildChapterReveals('.ch:not(.ch--closing)');   // Research … Edraak, after READ
      const closingCleanup = buildChapterReveals('.ch--closing');            // Looking ahead, after Global networks

      return () => { document.documentElement.classList.remove('has-turns'); ScrollTrigger.removeEventListener('refreshInit', ceoOverlap); gsap.set('.chapter--education', { clearProps: 'marginTop' }); educationCleanup(); literacyDividerCleanup(); ScrollTrigger.removeEventListener('refreshInit', researchOverlap); gsap.set(['.chapter--literacy', '#research-and-evidence'], { clearProps: 'marginTop' }); split.revert(); quoteSplit.revert(); glanceCleanup(); evidenceCleanup(); bridgeCleanup(); iqraliCleanup(); parentCleanup(); readCleanup(); chapterCleanup(); closingCleanup(); };
    }
  );
  window.qrfMotionReady = true;   // read by the safety net in index.html's <head>
}
