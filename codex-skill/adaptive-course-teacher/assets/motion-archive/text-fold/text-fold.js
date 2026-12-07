// 折叠：正文里标了要点句（.rc-brief，作者原句一字不改）的页面，顶栏多一个“折叠”开关。折叠时每段只显示要点句，
// 段末一个省略号；点一段在原地展开全文，展开后段末有一个“折回”小按钮，只有点它才收回（乱点不会收回去）。
// 默认折叠；读者关掉后记在本机，换一章也保持关着。没有要点句的页面不出现。
// 动效（学 TextFold）：要点句里每个字从旧位置滑到新位置。为了不改动正文排版（改了会让断行跳一下），
// 不去拆正文，而是量出每个字的位置，在上面一层放这些字的替身飞过去，落定后换回正文；折起来的句子淡入，
// 段落高度平滑变化；展开后读过的要点句淡一档（替身在路上就变过去），新出来的句子是正文墨色。只动视野里的段落；减少动态效果时只淡入淡出
(() => {
  const tools = document.querySelector('.rc-bar .rc-tools');
  if (!tools || !document.querySelector('p[data-fold]')) return;
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const spring = getComputedStyle(root).getPropertyValue('--rc-spring').trim() || 'cubic-bezier(0.23,1,0.32,1)';
  const easeOut = 'cubic-bezier(0.23,1,0.32,1)';
  const FLY = 520;

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'rc-toggle rc-skim-toggle';
  toggle.setAttribute('role', 'switch');
  toggle.textContent = '折叠';
  toggle.title = '每段只显示作者原文里的要点句，点一段展开全文';
  const refoldButton = () => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'rc-refold';
    button.title = '折回要点';
    button.setAttribute('aria-label', '折回要点');
    button.innerHTML = '<svg viewBox="0 0 16 12" aria-hidden="true"><path d="M3 9 8 4l5 5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    return button;
  };
  // 对照页里一段的原文和译文是一对，一起开合
  const pair = (p) => [...(p.closest('.bilingual')?.querySelectorAll(':scope > p[data-fold]') || [p])];
  const setOpen = (p, open) => {
    p.classList.toggle('rc-open', open);
    p.querySelector(':scope > .rc-refold')?.remove();
    if (open) p.append(refoldButton());
  };

  // 要点句里每个看得见的字的位置（只量，不改正文）
  const glyphs = (p) => {
    const out = [];
    const range = document.createRange();
    for (const brief of p.querySelectorAll('.rc-brief')) {
      const walker = document.createTreeWalker(brief, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        // 量的时候就把字体和颜色记成定值：computed style 是活的，正文变透明后再读就成了透明
        const cs = getComputedStyle(node.parentElement);
        const style = { fontFamily: cs.fontFamily, fontSize: cs.fontSize, fontWeight: cs.fontWeight, fontStyle: cs.fontStyle, color: cs.color };
        let i = 0;
        for (const ch of node.data) {
          const next = i + ch.length;
          if (ch.trim()) {
            range.setStart(node, i);
            range.setEnd(node, next);
            const rect = range.getClientRects()[0];
            if (rect && rect.width) out.push({ ch, rect, style });
          }
          i = next;
        }
      }
    }
    return out;
  };
  const visible = (p) => {
    const r = p.getBoundingClientRect();
    return r.bottom > 0 && r.top < innerHeight;
  };

  // change() 改变折叠状态；paragraphs 里在视野内的段落会动起来
  const fold = (paragraphs, change, opening) => {
    const moving = paragraphs.filter(visible).slice(0, 16);
    for (const p of moving) p.rcStop?.();
    if (reduce.matches || !moving.length) {
      change();
      if (opening) for (const p of moving) for (const rest of p.querySelectorAll('.rc-rest')) rest.animate({ opacity: [0, 1] }, { duration: 200, easing: 'ease' });
      return;
    }
    const run = () => {
      const before = moving.map((p) => ({ p, glyphs: glyphs(p), height: p.getBoundingClientRect().height }));
      change();
      const layer = document.createElement('div');
      layer.className = 'rc-fly';
      layer.setAttribute('aria-hidden', 'true');
      document.body.append(layer);
      const sx = scrollX;
      const sy = scrollY;
      const all = [];
      for (const { p, glyphs: from, height } of before) {
        const to = glyphs(p);
        const animations = [];
        p.classList.add('rc-flying');
        from.forEach((g, i) => {
          const end = to[i];
          if (!end || end.ch !== g.ch) return;
          const twin = document.createElement('span');
          twin.textContent = g.ch;
          const s = g.style;
          Object.assign(twin.style, {
            left: `${end.rect.left + sx}px`, top: `${end.rect.top + sy}px`, height: `${end.rect.height}px`, lineHeight: `${end.rect.height}px`,
            fontFamily: s.fontFamily, fontSize: s.fontSize, fontWeight: s.fontWeight, fontStyle: s.fontStyle, color: s.color,
          });
          layer.append(twin);
          const dx = g.rect.left - end.rect.left;
          const dy = g.rect.top - end.rect.top;
          // 替身飞的时候保持原来的墨色，只管移动；变色等落定以后再慢慢来（见下面），免得边动边变显得生硬
          if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) animations.push(twin.animate({ transform: [`translate(${dx}px, ${dy}px)`, 'none'] }, { duration: FLY, easing: spring }));
        });
        const after = p.getBoundingClientRect().height;
        if (Math.abs(after - height) > 1) animations.push(p.animate({ height: [`${height}px`, `${after}px`] }, { duration: 380, easing: easeOut }));
        if (opening) for (const rest of p.querySelectorAll('.rc-rest')) animations.push(rest.animate({ opacity: [0, 1] }, { duration: 360, delay: 120, easing: easeOut, fill: 'backwards' }));
        let stopped = false;
        p.rcStop = () => { if (stopped) return; stopped = true; animations.forEach((a) => a.cancel()); p.classList.remove('rc-flying'); };
        all.push(...animations);
        // 落定后换回正文；读过的要点句这时才从原来的墨色慢慢退成淡墨（展开），或慢慢回到正文墨色（折回）
        const fromColor = from[0]?.style.color;
        const toColor = to[0]?.style.color;
        Promise.allSettled(animations.map((a) => a.finished)).then(() => {
          if (stopped) return;
          stopped = true;
          p.classList.remove('rc-flying');
          if (!fromColor || !toColor || fromColor === toColor) return;
          for (const brief of p.querySelectorAll('.rc-brief')) {
            brief.animate({ color: [fromColor, toColor] }, { duration: opening ? 900 : 450, delay: opening ? 120 : 0, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'backwards' });
          }
        });
      }
      Promise.allSettled(all.map((a) => a.finished)).then(() => layer.remove());
      // 保险：动画迟迟没放完（页面在后台被放慢等）时，换回正文、收掉替身，不留空白
      setTimeout(() => { for (const { p } of before) p.rcStop?.(); layer.remove(); }, FLY + 1500);
    };
    if (opening) { run(); return; }
    // 收回：先让要折起来的句子淡出，再让要点句滑回去
    const fading = moving.flatMap((p) => [...p.querySelectorAll('.rc-rest')].map((rest) =>
      rest.animate({ opacity: [1, 0] }, { duration: 140, easing: 'ease', fill: 'forwards' })));
    Promise.allSettled(fading.map((a) => a.finished)).then(() => { run(); fading.forEach((a) => a.cancel()); });
  };

  const setSkim = (on) => {
    root.classList.toggle('rc-skim', on);
    toggle.setAttribute('aria-checked', String(on));
    for (const p of document.querySelectorAll('p[data-fold].rc-open')) setOpen(p, false);
  };
  let saved = true;
  try { saved = localStorage.getItem('rc-skim') !== '0'; } catch { /* 存不了就每次按默认折叠 */ }
  setSkim(saved);
  tools.prepend(toggle);
  // 顶栏的点击处理已经翻转了 aria-checked 并派发 change
  toggle.addEventListener('change', () => {
    const on = toggle.getAttribute('aria-checked') === 'true';
    toggle.setAttribute('aria-checked', String(!on));  // 先复原，由 setSkim 在动画里改
    const targets = [...document.querySelectorAll('p[data-fold]')].filter((p) => !p.classList.contains('rc-open'));
    fold(targets, () => setSkim(on), !on);
    try { localStorage.setItem('rc-skim', on ? '1' : '0'); } catch { /* 同上 */ }
  });
  document.addEventListener('click', (event) => {
    if (!root.classList.contains('rc-skim')) return;
    const refold = event.target.closest('.rc-refold');
    if (refold) {
      const both = pair(refold.closest('p[data-fold]'));
      fold(both, () => both.forEach((p) => setOpen(p, false)), false);
      return;
    }
    if (event.target.closest('a, button, .note-zone')) return;
    const p = event.target.closest('p[data-fold]:not(.rc-open)');
    if (!p || getSelection().toString()) return;
    const both = pair(p);
    fold(both, () => both.forEach((one) => setOpen(one, true)), true);
  });
})();
