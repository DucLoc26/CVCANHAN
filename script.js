/* ============================================================
   script.js — Nền sao đi theo chuột

   Hiệu ứng gồm:
   1. Các chấm sao trôi nhẹ, nối với nhau thành chòm sao.
   2. Khi di chuột, các chấm sao gần đó bị hút theo con trỏ
      và nối tia sáng về phía con trỏ.
   3. Một chuỗi ngôi sao vàng chạy theo con trỏ như đuôi sao chổi.
   4. Bấm chuột (hoặc chạm màn hình) để bắn một chùm sao nhỏ.
   ============================================================ */

(() => {
  'use strict';

  const canvas = document.getElementById('stars');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ===== CẤU HÌNH: chỉnh các số này để đổi cảm giác hiệu ứng ===== */
  const CONFIG = {
    dotDensity: 11000,   // số px² cho mỗi chấm sao (nhỏ hơn = nhiều sao hơn)
    maxDots: 130,        // tối đa bao nhiêu chấm sao
    linkDistance: 120,   // khoảng cách tối đa để hai chấm sao nối nhau
    pullRadius: 170,     // bán kính con trỏ hút các chấm sao
    pullStrength: 0.045, // lực hút (lớn hơn = sao bám chuột mạnh hơn)
    trailLength: 12,     // số ngôi sao trong đuôi chạy theo chuột
    gold: '246,195,91',  // màu vàng (RGB)
    red: '214,69,52'     // màu đỏ (RGB)
  };

  let w = 0;
  let h = 0;
  let dpr = 1;
  let dots = [];
  const sparks = [];

  const pointer = {
    cx: 0, cy: 0,      // toạ độ theo cửa sổ
    x: 0, y: 0,        // toạ độ theo canvas
    active: false,
    hasPos: false,
    justEntered: false,
    alpha: 0           // độ sáng của đuôi sao (mờ dần khi chuột rời đi)
  };

  const trail = Array.from({ length: CONFIG.trailLength }, () => ({ x: 0, y: 0 }));

  /* ---------- Khởi tạo ---------- */
  function makeDot() {
    const angle = Math.random() * Math.PI * 2;
    const speed = reduceMotion ? 0 : 0.08 + Math.random() * 0.22;
    const bx = Math.cos(angle) * speed;
    const by = Math.sin(angle) * speed;
    return {
      x: Math.random() * w,
      y: Math.random() * h,
      bx, by,
      vx: bx, vy: by,
      r: 0.8 + Math.random() * 1.6,
      phase: Math.random() * Math.PI * 2,
      red: Math.random() < 0.18
    };
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Giữ các chấm sao cũ, chỉ thêm hoặc bớt cho đủ số lượng
    const target = Math.max(30, Math.min(CONFIG.maxDots, Math.round((w * h) / CONFIG.dotDensity)));
    while (dots.length < target) dots.push(makeDot());
    dots.length = Math.min(dots.length, target);

    if (reduceMotion) draw(0);
  }

  /* ---------- Chuột / cảm ứng ---------- */
  function toCanvas(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  }

  function onMove(e) {
    pointer.cx = e.clientX;
    pointer.cy = e.clientY;
    if (!pointer.active) pointer.justEntered = true;
    pointer.active = true;
    pointer.hasPos = true;
  }

  function onDown(e) {
    if (e.button !== undefined && e.button > 0) return;
    onMove(e);
    const p = toCanvas(e.clientX, e.clientY);
    burst(p.x, p.y);
  }

  function onLeave() {
    pointer.active = false;
  }

  function onUp(e) {
    // Trên điện thoại: nhấc tay ra thì đuôi sao mờ dần
    if (e.pointerType && e.pointerType !== 'mouse') pointer.active = false;
  }

  /* ---------- Tia lửa ---------- */
  function addSpark(x, y, vx, vy, size, decay) {
    if (sparks.length > 160) sparks.shift();
    sparks.push({
      x, y, vx, vy, size, decay,
      life: 1,
      rot: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 0.12,
      gold: Math.random() < 0.7
    });
  }

  function burst(x, y) {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + Math.random() * 0.4;
      const s = 1.5 + Math.random() * 2.5;
      addSpark(x, y, Math.cos(a) * s, Math.sin(a) * s, 3 + Math.random() * 4, 0.022);
    }
  }

  /* ---------- Cập nhật ---------- */
  function update() {
    // Đổi toạ độ con trỏ sang toạ độ canvas (đúng cả khi trang đang cuộn)
    if (pointer.hasPos) {
      const p = toCanvas(pointer.cx, pointer.cy);
      pointer.x = p.x;
      pointer.y = p.y;
    }

    pointer.alpha += ((pointer.active ? 1 : 0) - pointer.alpha) * 0.08;

    // Chấm sao
    const R = CONFIG.pullRadius;
    for (const d of dots) {
      d.vx += (d.bx - d.vx) * 0.03;
      d.vy += (d.by - d.vy) * 0.03;

      if (pointer.active) {
        const dx = pointer.x - d.x;
        const dy = pointer.y - d.y;
        const dist = Math.hypot(dx, dy);
        if (dist < R && dist > 28) {
          const f = (1 - dist / R) * CONFIG.pullStrength;
          d.vx += (dx / dist) * f;
          d.vy += (dy / dist) * f;
        }
      }

      const sp = Math.hypot(d.vx, d.vy);
      if (sp > 2) {
        d.vx = (d.vx / sp) * 2;
        d.vy = (d.vy / sp) * 2;
      }

      d.x += d.vx;
      d.y += d.vy;

      if (d.x < -10) d.x = w + 10; else if (d.x > w + 10) d.x = -10;
      if (d.y < -10) d.y = h + 10; else if (d.y > h + 10) d.y = -10;
    }

    // Đuôi sao chạy theo chuột
    if (pointer.hasPos) {
      if (pointer.justEntered) {
        for (const t of trail) { t.x = pointer.x; t.y = pointer.y; }
        pointer.justEntered = false;
      }

      const head = trail[0];
      const prevX = head.x;
      const prevY = head.y;

      let tx = pointer.x;
      let ty = pointer.y;
      for (let i = 0; i < trail.length; i++) {
        const t = trail[i];
        const ease = 0.34 - i * 0.015;
        t.x += (tx - t.x) * ease;
        t.y += (ty - t.y) * ease;
        tx = t.x;
        ty = t.y;
      }

      // Rơi vài tia sáng khi chuột di chuyển nhanh
      const speed = Math.hypot(head.x - prevX, head.y - prevY);
      if (pointer.active && speed > 2.5 && Math.random() < 0.55) {
        addSpark(
          head.x + (Math.random() - 0.5) * 10,
          head.y + (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * 0.8,
          (Math.random() - 0.5) * 0.8 + 0.15,
          2 + Math.random() * 3.5,
          0.02
        );
      }
    }

    // Tia sáng
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx;
      s.y += s.vy;
      s.vx *= 0.96;
      s.vy *= 0.96;
      s.rot += s.spin;
      s.life -= s.decay;
      if (s.life <= 0) sparks.splice(i, 1);
    }
  }

  /* ---------- Vẽ ---------- */
  function drawStar(x, y, r, rot, color, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? r : r * 0.3;
      ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function draw(t) {
    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = 1;

    // Nối các chấm sao thành chòm sao
    const L = CONFIG.linkDistance;
    for (let i = 0; i < dots.length; i++) {
      const a = dots[i];
      for (let j = i + 1; j < dots.length; j++) {
        const b = dots[j];
        const dx = a.x - b.x;
        if (dx > L || dx < -L) continue;
        const dy = a.y - b.y;
        if (dy > L || dy < -L) continue;
        const dist = Math.hypot(dx, dy);
        if (dist >= L) continue;
        const alpha = (1 - dist / L) * 0.3;
        ctx.strokeStyle = (a.red || b.red)
          ? `rgba(${CONFIG.red},${alpha * 1.6})`
          : `rgba(255,255,255,${alpha})`;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }

    // Tia sáng nối từ con trỏ tới các chấm sao gần đó
    if (!reduceMotion && pointer.alpha > 0.02) {
      const R = CONFIG.pullRadius;
      for (const d of dots) {
        const dist = Math.hypot(pointer.x - d.x, pointer.y - d.y);
        if (dist >= R) continue;
        const alpha = (1 - dist / R) * 0.75 * pointer.alpha;
        ctx.strokeStyle = `rgba(${CONFIG.gold},${alpha})`;
        ctx.beginPath();
        ctx.moveTo(pointer.x, pointer.y);
        ctx.lineTo(d.x, d.y);
        ctx.stroke();
      }
    }

    // Chấm sao (nhấp nháy nhẹ)
    for (const d of dots) {
      const twinkle = 0.6 + 0.4 * Math.sin(t * 0.002 + d.phase);
      ctx.fillStyle = d.red
        ? `rgba(${CONFIG.red},${0.4 + 0.5 * twinkle})`
        : `rgba(255,255,255,${0.35 + 0.5 * twinkle})`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }

    if (reduceMotion) return;

    // Tia sáng nhỏ
    for (const s of sparks) {
      drawStar(s.x, s.y, s.size * s.life + 1, s.rot, s.gold ? `rgb(${CONFIG.gold})` : '#fff', s.life);
    }

    // Đuôi sao chạy theo chuột (vẽ từ đuôi lên đầu)
    if (pointer.hasPos && pointer.alpha > 0.02) {
      for (let i = trail.length - 1; i >= 0; i--) {
        const k = 1 - i / trail.length;
        const p = trail[i];
        drawStar(
          p.x, p.y,
          3 + k * 9,
          t * 0.002 + i * 0.4,
          i === 0 ? '#ffffff' : `rgb(${CONFIG.gold})`,
          Math.pow(k, 1.2) * pointer.alpha
        );
      }
    }

    ctx.globalAlpha = 1;
  }

  /* ---------- Vòng lặp ---------- */
  function loop(t) {
    update();
    draw(t);
    requestAnimationFrame(loop);
  }

  window.addEventListener('resize', resize);
  resize();

  if (!reduceMotion) {
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    window.addEventListener('blur', onLeave);
    document.documentElement.addEventListener('mouseleave', onLeave);
    requestAnimationFrame(loop);
  }
})();
