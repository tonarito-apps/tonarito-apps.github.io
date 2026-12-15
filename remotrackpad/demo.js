// 最初の画面の動く見本。端末の絵の上のトラックパッドをなぞると、上のMacの画面のポインタが動く。
// 指: 1本でなぞる＝ポインタ、タップ＝クリック、2本でなぞる＝スクロール。
// マウス: トラックパッドの上で動かす＝ポインタ、クリック＝クリック、ホイール＝スクロール。
// だれも触っていないあいだは、ポインタがゆっくり動いて見本だと分かるようにする（「視差効果を減らす」の設定のときは動かさない）。
(() => {
  const demo = document.getElementById('demo');
  if (!demo) return;
  const mac = demo.querySelector('.mac'), pad = demo.querySelector('.pad');
  const pointer = demo.querySelector('.pointer'), ring = demo.querySelector('.ring'), finger = demo.querySelector('.finger');
  const roll = demo.querySelector('.roll'), clip = demo.querySelector('.clip'), practice = demo.querySelector('.practice');
  const hint = document.getElementById('demo-hint');

  let x = 0.5, y = 0.62;          // ポインタの位置（Macの画面の幅・高さに対する割合）
  let scroll = 0, moved = 0, used = false;
  const touches = new Map();      // いま触っている指: id → {x, y, x0, y0, t0, travel}

  const draw = () => {
    const r = mac.getBoundingClientRect();
    pointer.style.transform = `translate(${x * r.width}px, ${y * r.height}px)`;
  };
  const tick = (task) => {
    const li = practice.querySelector(`[data-task="${task}"]`);
    if (!li || li.classList.contains('ok')) return;
    li.classList.add('ok');
    if (practice.querySelectorAll('li.ok').length === 3) {
      practice.classList.add('all');
      hint.textContent = 'Macにつなぐと、同じ操作でMacを動かせます';
    }
  };
  const start = () => {
    if (used) return;
    used = true;
    demo.classList.add('used');
    hint.textContent = matchMedia('(pointer: fine)').matches
      ? '動かす・クリック・ホイールで、左の3つを試せます'
      : 'なぞる・タップ・2本指でなぞる、の3つを試せます';
  };
  const move = (dx, dy) => {
    const r = mac.getBoundingClientRect(), p = pad.getBoundingClientRect();
    const gain = (r.width / p.width) * 1.25;
    x = Math.min(0.985, Math.max(0, x + (dx * gain) / r.width));
    y = Math.min(0.94, Math.max(0, y + (dy * gain) / r.height));
    moved += Math.abs(dx) + Math.abs(dy);
    if (moved > 60) tick('move');
    draw();
  };
  const click = () => {
    const r = mac.getBoundingClientRect();
    ring.style.transform = `translate(${x * r.width}px, ${y * r.height}px)`;
    ring.classList.remove('go'); void ring.offsetWidth; ring.classList.add('go');
    tick('click');
  };
  const scrollBy = (dy) => {
    const max = Math.max(0, roll.scrollHeight - clip.clientHeight);
    const before = scroll;
    scroll = Math.min(max, Math.max(0, scroll + dy));
    roll.style.transform = `translateY(${-scroll}px)`;
    if (Math.abs(scroll - before) > 0 && scroll > 12) tick('scroll');
  };

  pad.addEventListener('pointerdown', (e) => {
    start();
    if (e.pointerType === 'mouse') return;
    try { pad.setPointerCapture(e.pointerId); } catch (_) {}
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY, t0: performance.now(), travel: 0 });
    showFinger(e);
  });
  pad.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') { start(); move(e.movementX, e.movementY); return; }
    const t = touches.get(e.pointerId);
    if (!t) return;
    const dx = e.clientX - t.x, dy = e.clientY - t.y;
    t.x = e.clientX; t.y = e.clientY; t.travel += Math.abs(dx) + Math.abs(dy);
    if (touches.size >= 2) scrollBy(-dy / touches.size * 1.2);
    else { move(dx, dy); showFinger(e); }
  });
  const lift = (e) => {
    const t = touches.get(e.pointerId);
    if (!t) return;
    touches.delete(e.pointerId);
    finger.classList.remove('on');
    if (touches.size === 0 && t.travel < 8 && performance.now() - t.t0 < 300) click();
  };
  pad.addEventListener('pointerup', lift);
  pad.addEventListener('pointercancel', lift);
  pad.addEventListener('click', (e) => { if (e.pointerType === 'mouse' || e.detail > 0 && touches.size === 0 && e.pointerType !== 'touch' && e.pointerType !== 'pen') { start(); click(); } });
  // ホイールは、見本を触りはじめたあとだけ受け取る（ページを流している途中に、たまたま上を通っただけでは止めない）
  pad.addEventListener('wheel', (e) => { if (!used) return; e.preventDefault(); scrollBy(e.deltaY * 0.5); }, { passive: false });
  // キーボードだけで見る人向け: 矢印で動かす・Enterでクリック・PageDown/PageUpでスクロール
  pad.addEventListener('keydown', (e) => {
    const k = { ArrowLeft: [-14, 0], ArrowRight: [14, 0], ArrowUp: [0, -14], ArrowDown: [0, 14] }[e.key];
    if (k) { start(); move(k[0], k[1]); e.preventDefault(); }
    else if (e.key === 'Enter' || e.key === ' ') { start(); click(); e.preventDefault(); }
    else if (e.key === 'PageDown' || e.key === 'PageUp') { start(); scrollBy(e.key === 'PageDown' ? 30 : -30); e.preventDefault(); }
  });
  function showFinger(e) {
    const p = pad.getBoundingClientRect();
    finger.style.transform = `translate(${e.clientX - p.left}px, ${e.clientY - p.top}px)`;
    finger.classList.add('on');
  }

  // 触られる前の、ゆっくりした見本の動き
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const t0 = performance.now();
  const idle = (now) => {
    if (used) return;
    const s = (now - t0) / 1000;
    x = 0.5 + 0.2 * Math.sin(s * 0.9);
    y = 0.6 + 0.14 * Math.sin(s * 1.5 + 1);
    draw();
    const p = pad.getBoundingClientRect();
    finger.style.transform = `translate(${p.width * (0.5 + 0.22 * Math.sin(s * 0.9))}px, ${p.height * (0.5 + 0.25 * Math.sin(s * 1.5 + 1))}px)`;
    finger.classList.add('on');
    requestAnimationFrame(idle);
  };
  draw();
  addEventListener('resize', draw);
  if (!calm) requestAnimationFrame(idle);
})();

// 「使っている様子」の短い動画: 画面に入ったら再生し、出たら止める。「視差効果を減らす」の設定のときは自動で再生せず、再生ボタンを出す。
(() => {
  const clips = document.querySelectorAll('.clips video');
  if (!clips.length) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
    clips.forEach((v) => { v.controls = true; });
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) e.target.play().catch(() => { e.target.controls = true; }); else e.target.pause(); });
  }, { threshold: 0.35 });
  clips.forEach((v) => io.observe(v));
})();
