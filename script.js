(() => {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(pointer: fine)').matches;

  // Scroll progress bar
  const bar = document.querySelector('.progress');
  const onScroll = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.setProperty('--p', max > 0 ? scrollY / max : 0);
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Fade sections in as they appear
  const reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const seen = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add('in');
        seen.unobserve(e.target);
      });
    }, { threshold: 0.12 });
    reveals.forEach((el) => seen.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('in'));
  }

  // Project cards: spotlight and slight tilt
  if (finePointer && !still) {
    document.querySelectorAll('.card').forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width;
        const y = (e.clientY - r.top) / r.height;
        card.style.setProperty('--mx', `${x * 100}%`);
        card.style.setProperty('--my', `${y * 100}%`);
        card.style.setProperty('--rx', `${(0.5 - y) * 4}deg`);
        card.style.setProperty('--ry', `${(x - 0.5) * 4}deg`);
      });
      card.addEventListener('pointerleave', () => {
        card.style.setProperty('--rx', '0deg');
        card.style.setProperty('--ry', '0deg');
      });
    });
  }

  // Typewriter in the headline
  const rotator = document.getElementById('rotator');
  if (!still) {
    const words = rotator.dataset.words.split('|');
    let word = 0;
    let length = words[0].length;
    let deleting = true;
    const type = () => {
      length += deleting ? -1 : 1;
      rotator.textContent = words[word].slice(0, length);
      let wait = deleting ? 35 : 70;
      if (deleting && length === 0) {
        deleting = false;
        word = (word + 1) % words.length;
        wait = 300;
      } else if (!deleting && length === words[word].length) {
        deleting = true;
        wait = 1800;
      }
      setTimeout(type, wait);
    };
    setTimeout(type, 1800);
  }

  // Snake in the hero: follows the cursor, or hunts food on its own
  const canvas = document.getElementById('snake');
  const ctx = canvas.getContext('2d');
  const scoreEl = document.getElementById('score');
  if (!ctx || still) return;

  const GAP = 9;        // distance between body segments
  const SPEED = 190;    // pixels per second
  const TURN = 4.2;     // radians per second
  let width = 0;
  let height = 0;
  let angle = -0.4;
  let score = 0;
  let pointer = null;
  let pointerTime = 0;
  let body = [];
  let food = [];
  let length = 26;
  let frame = 0;
  let last = 0;
  let visible = true;

  const spot = () => ({
    x: 30 + Math.random() * Math.max(1, width - 60),
    y: 80 + Math.random() * Math.max(1, height - 140),
    phase: Math.random() * 6,
  });

  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!body.length) {
      body = Array.from({ length }, (_, i) => ({ x: width * 0.72 - i * GAP, y: height * 0.3 }));
      food = Array.from({ length: width < 600 ? 5 : 9 }, spot);
    }
  }

  function step(dt, now) {
    const head = body[0];
    let target;
    if (pointer && now - pointerTime < 2500) {
      target = pointer;
    } else {
      target = food.reduce((a, b) =>
        Math.hypot(a.x - head.x, a.y - head.y) < Math.hypot(b.x - head.x, b.y - head.y) ? a : b);
    }
    const want = Math.atan2(target.y - head.y, target.x - head.x);
    const diff = Math.atan2(Math.sin(want - angle), Math.cos(want - angle));
    angle += Math.max(-TURN * dt, Math.min(TURN * dt, diff));

    head.x += Math.cos(angle) * SPEED * dt;
    head.y += Math.sin(angle) * SPEED * dt;

    while (body.length < length) body.push({ ...body[body.length - 1] });
    for (let i = 1; i < body.length; i++) {
      const prev = body[i - 1];
      const part = body[i];
      const d = Math.hypot(part.x - prev.x, part.y - prev.y);
      if (d > GAP) {
        part.x = prev.x + ((part.x - prev.x) / d) * GAP;
        part.y = prev.y + ((part.y - prev.y) / d) * GAP;
      }
    }

    food.forEach((f, i) => {
      if (Math.hypot(f.x - head.x, f.y - head.y) < 20) {
        food[i] = spot();
        scoreEl.textContent = ++score;
        length = length >= 70 ? 26 : length + 3;
        body.length = Math.min(body.length, length);
      }
    });
  }

  function draw(now) {
    ctx.clearRect(0, 0, width, height);

    food.forEach((f) => {
      const r = 3.5 + Math.sin(now / 300 + f.phase) * 1.2;
      ctx.fillStyle = 'rgba(69, 224, 255, 0.18)';
      ctx.beginPath();
      ctx.arc(f.x, f.y, r * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#45e0ff';
      ctx.beginPath();
      ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
      ctx.fill();
    });

    for (let i = body.length - 1; i >= 0; i--) {
      const t = i / body.length;
      ctx.fillStyle = `hsla(${78 + t * 175}, 100%, 64%, ${0.85 - t * 0.6})`;
      ctx.beginPath();
      ctx.arc(body[i].x, body[i].y, 9 - t * 6, 0, Math.PI * 2);
      ctx.fill();
    }

    const head = body[0];
    ctx.fillStyle = '#07080d';
    [-0.7, 0.7].forEach((side) => {
      ctx.beginPath();
      ctx.arc(head.x + Math.cos(angle + side) * 5, head.y + Math.sin(angle + side) * 5, 2, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function loop(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    step(dt, now);
    draw(now);
    frame = requestAnimationFrame(loop);
  }

  function run(on) {
    cancelAnimationFrame(frame);
    if (on) {
      last = performance.now();
      frame = requestAnimationFrame(loop);
    }
  }

  canvas.parentElement.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    pointer = { x: e.clientX - r.left, y: e.clientY - r.top };
    pointerTime = performance.now();
  });
  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => run(visible && !document.hidden));
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      run(visible && !document.hidden);
    }).observe(canvas);
  }

  resize();
  draw(0);
  run(true);
})();
