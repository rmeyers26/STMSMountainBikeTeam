/**
 * STMS Mountain Bike Team — Cinematic effects
 * No dependencies. Loaded on pages whose <body> has class "cine".
 *
 * Each effect is its own small function (initX) so one can be removed or
 * debugged without touching the others. If anything fails the page still
 * works: the CSS only hides content once `html.cine-js` is set, and that
 * is the very first thing this file does.
 */
(function () {
  'use strict';

  if (!document.body.classList.contains('cine')) return;

  var root = document.documentElement;
  root.classList.add('cine-js');

  // True when the visitor's OS asks for less motion (accessibility).
  var reduceMotion = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* --------------------------------------------------
     1. Film overlays: grain, vignette, scroll-progress bar
  -------------------------------------------------- */
  function initOverlays() {
    ['cine-grain', 'cine-vignette'].forEach(function (cls) {
      var el = document.createElement('div');
      el.className = cls;
      el.setAttribute('aria-hidden', 'true');
      document.body.appendChild(el);
    });
    var bar = document.createElement('div');
    bar.className = 'cine-progress';
    bar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(bar);
    return bar;
  }

  /* --------------------------------------------------
     2. Letterbox bars that slide open (home page only)
  -------------------------------------------------- */
  function initLetterbox(hasHero) {
    if (!hasHero || reduceMotion) {
      document.body.classList.add('cine-ready');
      return;
    }
    ['top', 'bot'].forEach(function (pos) {
      var bar = document.createElement('div');
      bar.className = 'cine-bar ' + pos;
      bar.setAttribute('aria-hidden', 'true');
      document.body.appendChild(bar);
    });
    // Wait until the page has loaded so the "open" transition is smooth.
    var go = function () { requestAnimationFrame(function () { document.body.classList.add('cine-ready'); }); };
    if (document.readyState === 'complete') go(); else window.addEventListener('load', go);
    // Safety net: never leave bars covering the page.
    setTimeout(function () { document.body.classList.add('cine-ready'); }, 2500);
    // Remove the bars from the DOM once they have slid away.
    setTimeout(function () {
      document.querySelectorAll('.cine-bar').forEach(function (b) { b.remove(); });
    }, 5200);
  }

  /* --------------------------------------------------
     3. Scroll-reveal using IntersectionObserver
        (the browser tells us when an element enters view,
         far cheaper than listening to every scroll event)
  -------------------------------------------------- */
  function initReveal() {
    var targets = document.querySelectorAll(
      '.section-header, .card, .quick-link-item, .step-item, .cine-stat, ' +
      '.cine-manifesto p, .page-hero .container > *'
    );
    if (!('IntersectionObserver' in window) || reduceMotion) return;

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        el.classList.add('is-in');
        io.unobserve(el);
        // After the animation, drop the class so it can't fight with
        // hover effects (e.g. .card:hover moves the card up).
        setTimeout(function () { el.classList.remove('cine-reveal', 'is-in'); }, 1400);
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -6% 0px' });

    targets.forEach(function (el, i) {
      el.classList.add('cine-reveal');
      // Stagger siblings slightly (max 0.4s) for a "cascade" feel.
      el.style.setProperty('--d', Math.min((i % 4) * 0.1, 0.4) + 's');
      io.observe(el);
    });
  }

  /* --------------------------------------------------
     4. Parallax (scroll + mouse) and nav tinting
  -------------------------------------------------- */
  function initScrollEffects(progressBar, hero) {
    var nav = document.querySelector('.navbar');
    var mouseX = 0, mouseY = 0, ticking = false;

    function update() {
      ticking = false;
      var y = window.scrollY || window.pageYOffset;
      var max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      progressBar.style.transform = 'scaleX(' + Math.min(1, y / max) + ')';
      if (nav) nav.classList.toggle('is-scrolled', y > 40);

      if (hero && !reduceMotion) {
        // 0 at top of page -> 1 once the hero has fully scrolled away.
        var p = Math.min(1, Math.max(0, y / Math.max(1, hero.offsetHeight)));
        hero.style.setProperty('--scroll', p.toFixed(4));
        hero.style.setProperty('--px', mouseX.toFixed(3));
        hero.style.setProperty('--py', mouseY.toFixed(3));
      }
    }
    function request() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }

    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);
    if (hero && !reduceMotion) {
      window.addEventListener('mousemove', function (e) {
        // Normalise pointer position to the range -1 .. +1
        mouseX = (e.clientX / window.innerWidth) * 2 - 1;
        mouseY = (e.clientY / window.innerHeight) * 2 - 1;
        request();
      }, { passive: true });
    }
    update();
  }

  /* --------------------------------------------------
     5. Floating embers / desert dust on a <canvas>
  -------------------------------------------------- */
  function initDust(hero) {
    var canvas = document.getElementById('cine-dust');
    if (!canvas || reduceMotion || !canvas.getContext) return;
    var ctx = canvas.getContext('2d');
    var particles = [], w = 0, h = 0, running = true;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);

    function resize() {
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // Fewer particles on small screens
      var count = Math.round(Math.min(90, Math.max(30, w / 16)));
      particles = [];
      for (var i = 0; i < count; i++) particles.push(spawn(true));
    }
    function spawn(anywhere) {
      return {
        x: Math.random() * w,
        y: anywhere ? Math.random() * h : h + 10,
        r: Math.random() * 1.8 + 0.4,
        vx: Math.random() * 0.5 + 0.1,        // drift right (wind)
        vy: -(Math.random() * 0.45 + 0.1),    // float upward
        a: Math.random() * 0.6 + 0.2,
        tw: Math.random() * Math.PI * 2       // twinkle phase
      };
    }
    function frame() {
      if (!running) return;
      ctx.clearRect(0, 0, w, h);
      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        p.x += p.vx; p.y += p.vy; p.tw += 0.03;
        if (p.y < -10 || p.x > w + 10) {
          // Particle left the screen: recycle it at the bottom.
          p = spawn(false);
          p.x = Math.random() * w;
          particles[i] = p;
        }
        var alpha = p.a * (0.6 + 0.4 * Math.sin(p.tw));
        ctx.beginPath();
        ctx.fillStyle = 'rgba(255,' + (170 + Math.floor(p.r * 30)) + ',90,' + alpha.toFixed(3) + ')';
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      requestAnimationFrame(frame);
    }

    resize();
    window.addEventListener('resize', resize);
    // Pause when the hero is off-screen or the tab is hidden (saves battery).
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) {
        var visible = en[0].isIntersecting;
        if (visible && !running) { running = true; frame(); }
        running = visible;
      }).observe(hero);
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) running = false; else if (!running) { running = true; frame(); }
    });
    frame();
  }

  /* --------------------------------------------------
     6. Count-up numbers  (<span data-count="23">)
  -------------------------------------------------- */
  function initCounters() {
    var nums = document.querySelectorAll('[data-count]');
    if (!nums.length) return;

    function run(el) {
      var target = parseFloat(el.getAttribute('data-count'));
      var suffix = el.getAttribute('data-suffix') || '';
      if (reduceMotion || isNaN(target)) { el.textContent = target + suffix; return; }
      var start = null, dur = 1800;
      function step(ts) {
        if (start === null) start = ts;
        var t = Math.min(1, (ts - start) / dur);
        var eased = 1 - Math.pow(1 - t, 3);          // ease-out cubic
        el.textContent = Math.round(target * eased) + suffix;
        if (t < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    }

    if (!('IntersectionObserver' in window)) { nums.forEach(run); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { run(e.target); io.unobserve(e.target); }
      });
    }, { threshold: 0.4 });
    nums.forEach(function (n) { io.observe(n); });
  }

  /* --------------------------------------------------
     Boot
  -------------------------------------------------- */
  function boot() {
    var hero = document.querySelector('.cine-hero');
    var progressBar = initOverlays();
    initLetterbox(!!hero);
    initReveal();
    initScrollEffects(progressBar, hero);
    if (hero) initDust(hero);
    initCounters();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
