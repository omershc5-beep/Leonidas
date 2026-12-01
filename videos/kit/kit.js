/* ערכת הזמן של הסרטונים. ציר זמן GSAP אחד, מושהה, שהמרנדר מזיז עם window.seek(t).
   חוק אחד: כל תנועה עוברת דרך ה-timeline. בלי setTimeout, בלי requestAnimationFrame ובלי Math.random בלי seed,
   אחרת הרינדור לא יוצא זהה לתצוגה. */
(function () {
  gsap.registerPlugin(SplitText);
  gsap.ticker.lagSmoothing(0);

  // מספר אקראי קבוע (seed), כדי שכל רינדור ייצא אותו דבר
  let s = 1337;
  const rand = (a = 0, b = 1) => { s = (s * 16807) % 2147483647; return a + (b - a) * ((s - 1) / 2147483646); };

  const tl = gsap.timeline({ paused: true });

  /** מגדיר את הסרטון. קוראים פעם אחת בראש הסקריפט של הפרויקט. */
  function video({ duration, fps = 30, width = 1080, height = 1920 }) {
    window.VIDEO = { duration, fps, width, height, ready: false };
    window.seek = t => { tl.seek(t, false); };
    const imgs = [...document.images].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; }));
    Promise.all([document.fonts.ready, ...imgs]).then(() => {
      tl.seek(0);
      window.VIDEO.ready = true;
      if (!navigator.webdriver) preview();   // בדפדפן רגיל: ניגון חי עם פס גלילה
    });
    return tl;
  }

  /** מציג סצנה (.scene) רק בין from ל-to. חיתוך חד, כמו עריכה. */
  function scene(sel, from, to) {
    tl.set(sel, { visibility: 'visible' }, from).set(sel, { visibility: 'hidden' }, to);
    return { from, to, dur: to - from };
  }

  /** המצלמה לא עומדת אף פעם: סחיפה רציפה, ודחיפת זום קטנה בכל חיתוך. */
  function camera(cuts, total) {
    tl.fromTo('#cam', { scale: 1.02, x: 0, y: 0, rotation: 0 }, { scale: 1.1, ease: 'none', duration: total }, 0);
    tl.to('#cam', { keyframes: Array.from({ length: Math.ceil(total / 2) }, () => ({ x: rand(-22, 22), y: rand(-30, 30), rotation: rand(-.8, .8), duration: 2, ease: 'sine.inOut' })) }, 0);
    cuts.forEach(t => tl.fromTo('#frame', { scale: 1.06 }, { scale: 1, duration: .45, ease: 'expo.out' }, t));
  }

  /** רעידה קצרה (לפגיעה, ברק, בום). */
  function shake(at, power = 18, dur = .35) {
    const n = Math.round(dur / .035);
    tl.to('#frame', { keyframes: [...Array.from({ length: n }, (_, i) => ({ x: rand(-1, 1) * power * (1 - i / n), y: rand(-1, 1) * power * (1 - i / n), duration: .035 })), { x: 0, y: 0, duration: .035 }] }, at);
  }

  /** כתובית: 1 עד 3 מילים. key = המילה שמודגשת. */
  function caption(text, at, dur = 1.6, key) {
    const el = document.createElement('div');
    el.className = 'cap';
    let hit = false;   // רק ההופעה הראשונה של מילת המפתח מודגשת
    el.innerHTML = text.split(' ').map(w => { const k = !hit && w === key; hit = hit || k; return `<span class="w${k ? ' key' : ''}">${w}</span>`; }).join(' ');
    document.getElementById('caps').appendChild(el);
    const ws = el.querySelectorAll('.w');
    tl.set(el, { autoAlpha: 0 }, 0)
      .set(el, { autoAlpha: 1 }, at)
      .from(ws, { yPercent: 70, scale: .6, autoAlpha: 0, duration: .32, stagger: .09, ease: 'back.out(2.4)' }, at)
      .to(el.querySelector('.key') || ws, { scale: 1.12, duration: .18, yoyo: true, repeat: 1, ease: 'power2.out' }, at + .3)
      .to(el, { autoAlpha: 0, yPercent: -30, duration: .2, ease: 'power2.in' }, at + dur - .2);
  }

  /** כותרת קינטית: האותיות נוחתות אחת אחרי השנייה. */
  function slam(sel, at, opts = {}) {
    const split = SplitText.create(sel, { type: opts.type || 'chars,words' });
    // מילה בלי עברית (מספר, אנגלית) צריכה כיוון LTR, אחרת האותיות המפוצלות מתהפכות: 300 נהיה 003
    split.words.forEach(w => { if (!/[\u0590-\u05FF]/.test(w.textContent)) w.style.direction = 'ltr'; });
    tl.from(opts.type === 'words' ? split.words : split.chars, { yPercent: 120, rotation: () => rand(-14, 14), scale: 1.6, autoAlpha: 0, duration: .42, stagger: opts.stagger ?? .04, ease: 'expo.out' }, at);
    return split;
  }

  /** מונה מספרים שרץ עד יעד. */
  function count(sel, to, at, dur = 1.2, from = 0) {
    const el = document.querySelector(sel), o = { v: from };
    tl.to(o, { v: to, duration: dur, ease: 'power3.out', onUpdate: () => { el.textContent = Math.round(o.v); } }, at);
    tl.set(o, { v: from, onComplete: () => { el.textContent = from; } }, 0);
  }

  /** מצב B: מעבר מאפור לצבע (--sat על אלמנט עם .grade). */
  function toColor(sel, at, dur = 1.2) { tl.fromTo(sel, { '--sat': 0 }, { '--sat': 1, duration: dur, ease: 'power2.inOut' }, at); }

  /** תצוגה חיה בדפדפן: רווח מנגן או עוצר, גרירה על הפס מזיזה בזמן. */
  function preview() {
    const bar = document.createElement('input');
    Object.assign(bar, { type: 'range', min: 0, max: window.VIDEO.duration, step: .001, value: 0 });
    bar.style.cssText = 'position:fixed;left:40px;right:40px;bottom:30px;z-index:999;width:calc(100% - 80px)';
    document.body.appendChild(bar);
    let playing = true, last = performance.now();
    bar.oninput = () => { playing = false; tl.seek(+bar.value); };
    addEventListener('keydown', e => { if (e.code === 'Space') { playing = !playing; last = performance.now(); } });
    (function loop(now) {
      if (playing) { let t = tl.time() + (now - last) / 1000; if (t > window.VIDEO.duration) t = 0; tl.seek(t); bar.value = t; }
      last = now; requestAnimationFrame(loop);
    })(performance.now());
    // התאמה לגודל החלון
    const fit = () => { const k = Math.min(innerWidth / window.VIDEO.width, innerHeight / window.VIDEO.height); document.body.style.cssText += `;transform:scale(${k});transform-origin:0 0`; };
    fit(); addEventListener('resize', fit);
  }

  window.Kit = { tl, video, scene, camera, shake, caption, slam, count, toColor, rand };
})();
