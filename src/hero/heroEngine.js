// Hero engine (ported from finding-house-hero.html): photo streams, composer, Finding morph and pin touchdown.
// It drives the markup in StageMarkup.jsx imperatively; initHero returns a cleanup for React.
import L from 'leaflet';

export function initHero(hooks = {}) {
  let _dead = false;
  const _timers = new Set(), _intervals = new Set(), _offs = [];
  const _raf = fn => (_dead ? 0 : requestAnimationFrame(t => { if (!_dead) fn(t); }));
  const _st = (fn, ms) => { const id = setTimeout(() => { _timers.delete(id); if (!_dead) fn(); }, ms); _timers.add(id); return id; };
  const _si = (fn, ms) => { const id = setInterval(fn, ms); _intervals.add(id); return id; };
  const _won = (t, f, o) => { window.addEventListener(t, f, o); _offs.push(() => window.removeEventListener(t, f, o)); };
  const _stubs = {};
  const _stub = id => _stubs[id] || (_stubs[id] = id === 'morphSelect' ? Object.assign(document.createElement('select'), { value: 'V1' }) : document.createElement('div'));

    // =========================================================================
    // 1. Embedded 5x2 Photography Spritesheet (10 Editorial Houses & Nature)
    // =========================================================================
    const SPRITE_DATA_URI = "./img/hero-sprite.jpg";

    const PHOTOS = [
      { col: 0, row: 0, label: 'Nhà gỗ hiện đại',   prompt: 'Tìm nhà gỗ kính thoáng sáng gần khu nhiều cây xanh.' },
      { col: 1, row: 0, label: 'Biệt thự sân vườn', prompt: 'Tìm nhà sân vườn thoáng mát, ánh sáng tự nhiên ban sáng.' },
      { col: 2, row: 0, label: 'View hồ yên tĩnh',  prompt: 'Tìm căn hộ view hồ yên tĩnh, thoáng gió.' },
      { col: 3, row: 0, label: 'Phòng khách sáng',  prompt: 'Tìm căn hộ nội thất tối giản, có ban công nắng sáng.' },
      { col: 4, row: 0, label: 'Ven biển thoáng',   prompt: 'Tìm nhà nghỉ dưỡng ven biển không gian mở.' },
      { col: 0, row: 1, label: 'Villa trắng',       prompt: 'Tìm căn hộ hiện đại tông trắng tối giản, đầy đủ tiện nghi.' },
      { col: 1, row: 1, label: 'Gần công viên',     prompt: 'Tìm phòng gần công viên nhiều cây xanh, yên tĩnh.' },
      { col: 2, row: 1, label: 'Sân vườn Nhật',     prompt: 'Tìm nhà có khoảng sân nhỏ trồng cây, yên bình.' },
      { col: 3, row: 1, label: 'Kiến trúc ấm',      prompt: 'Tìm studio phong cách ấm áp, sạch sẽ cho 2 người.' },
      { col: 4, row: 1, label: 'Ngoại ô yên bình',  prompt: 'Tìm nhà nguyên căn ngoại ô thoáng rộng, giá hợp lý.' }
    ];

    const VIET_TAGS = [
      {
        label: 'Chọn khu vực',
        prompt: 'Tôi muốn chọn khu vực trung tâm Hà Nội, đi lại thuận tiện',
        icon: `<svg class="w-3.5 h-3.5 shrink-0" style="color:var(--s-accent)" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>`
      },
      {
        label: 'Chọn người',
        prompt: 'Tìm phòng phù hợp cho 2 người ở, có gác xép hoặc 1 ngủ',
        icon: `<svg class="w-3.5 h-3.5 shrink-0" style="color:var(--s-accent)" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`
      },
      {
        label: 'Khu vực Hoàng Mai',
        prompt: 'Tìm phòng trọ hoặc căn hộ khu vực Hoàng Mai, thoáng sáng, an ninh tốt',
        icon: `<svg class="w-3.5 h-3.5 shrink-0" style="color:var(--s-accent)" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>`
      },
      {
        label: 'Ngân sách 5–8 triệu',
        prompt: 'Ngân sách khoảng 5–8 triệu/tháng, đầy đủ đồ cơ bản',
        icon: `<svg class="w-3.5 h-3.5 shrink-0" style="color:var(--s-accent)" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>`
      }
    ];

    const PLACEHOLDER_PHRASES = [
      'Mô tả căn nhà bạn đang tìm...',
      'Phòng 1 ngủ khu vực Hoàng Mai, có ban công...',
      'Nhà cho 2 người gần công viên, yên tĩnh...',
      'Căn hộ sáng thoáng, ngân sách 5–8 triệu...'
    ];

    // =========================================================================
    // 2. Math & Curved Bezier Helpers
    // =========================================================================
    const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
    const lerp = (a, b, t) => a + (b - a) * t;
    const mod1 = v => ((v % 1) + 1) % 1;
    const rand = (min, max) => min + Math.random() * (max - min);
    function smoothstep(e0, e1, x) {
      const t = clamp01((x - e0) / (e1 - e0));
      return t * t * (3 - 2 * t);
    }
    function easeOutBack(t) {
      const c1 = 1.14;
      const c3 = c1 + 1;
      const x = clamp01(t);
      return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
    }
    function normAngle180(deg) {
      let a = ((deg + 180) % 360 + 360) % 360 - 180;
      return a;
    }
    function lerpAngle(a, b, t) {
      const diff = ((b - a + 540) % 360) - 180;
      return a + diff * t;
    }
    // Quadratic Bezier position + exact derivative tangent vector
    function quadBezier(p0, pc, p1, t) {
      const u = 1 - t;
      return {
        x: u * u * p0.x + 2 * u * t * pc.x + t * t * p1.x,
        y: u * u * p0.y + 2 * u * t * pc.y + t * t * p1.y,
        tx: 2 * u * (pc.x - p0.x) + 2 * t * (p1.x - pc.x),
        ty: 2 * u * (pc.y - p0.y) + 2 * t * (p1.y - pc.y)
      };
    }

    // =========================================================================
    // 3. 4-Corner Curved Trajectories (Exact 4 Corners + 4 Reverse Behind Lanes!)
    //    - Starts cleanly at the 4 corners (-135°, -45°, +45°, +135°), strictly outside center
    //    - Trajectories NEVER reverse/swap flow direction; instead the trajectory angles
    //      themselves gradually, glacially shift into new formations over time (~2°/sec)!
    // =========================================================================
    let streams = [];
    let cards = [];
    let trajectoryDriftDir = 1; // ultra-slow continuous angular evolution direction (+1 or -1)
    const HERO_FLOW_SPEED = 0.72; // calm, slightly slower ambient flow speed in Hero state

    function createOrganicStreams(randomStartOffset = false) {
      // Exact 4-edge anchor angles: Top, Right, Bottom, Left (starting along the 4 edges!)
      const startOffset = randomStartOffset ? rand(0, Math.PI * 2) : 0;
      const edgeAngles = [
        -Math.PI * 0.5 + startOffset, // Top edge
         0             + startOffset, // Right edge
         Math.PI * 0.5 + startOffset, // Bottom edge
         Math.PI       + startOffset  // Left edge
      ];
      // Alternating crisp directions (Front vs Reverse Behind!) — steady, never flipping!
      const edgeDirs = [1, -1, 1, -1];
      trajectoryDriftDir = randomStartOffset ? (Math.random() < 0.5 ? 1 : -1) : 1;

      streams = [];

      edgeAngles.forEach((theta, idx) => {
        const dir = edgeDirs[idx];
        const frontId = `C${idx}-front`;
        const backId  = `C${idx}-back`;

        // Front corner curved trajectory (9 cards — ~50% denser, lush rhythmic stream!)
        streams.push({
          id: frontId,
          layer: 'front',
          count: 9,
          baseTheta: theta,
          dir,
          curVel: dir,
          baseSpeed: 0.068 + (idx % 2) * 0.008,
          depthFactor: 0.98, // Generous clear 4-corner perimeter (never deep into center!)
          bowFactor: 0.90 + (idx % 2) * 0.14,
          skewFactor: (idx % 2 === 0 ? 0.07 : -0.07),
          wobbleAmp: rand(0.08, 0.14),
          wobbleFreq: rand(0.055, 0.095),
          phaseSeed: idx * 1.45 + rand(0, 0.5),
          phase: (idx * 0.23) % 1,
          searchDelay: 0,
          warpPeak: rand(23.5, 29.5),
          warpBlend: 0,
          isDraining: false,
          drainOffset: 0
        });

        // Paired Behind corner curved trajectory — 7 cards (~50% denser), flows in REVERSE (-dir)!
        streams.push({
          id: backId,
          layer: 'back',
          count: 7,
          baseTheta: theta + (idx % 2 === 0 ? 0.06 : -0.06),
          dir: -dir, // ALWAYS reverse of front lane!
          curVel: -dir,
          baseSpeed: 0.046 + (idx % 2) * 0.006,
          depthFactor: 1.06, // Tucked neatly behind on the outer perimeter (zero center intrusion!)
          bowFactor: 0.84,
          skewFactor: (idx % 2 === 0 ? -0.06 : 0.06),
          wobbleAmp: rand(0.07, 0.12),
          wobbleFreq: rand(0.048, 0.085),
          phaseSeed: idx * 1.45 + 2.1,
          phase: (idx * 0.37 + 0.15) % 1,
          searchDelay: 0,
          warpPeak: rand(21.5, 27.5),
          warpBlend: 0,
          isDraining: false,
          drainOffset: 0
        });
      });

      // Build DOM cards with slight organic jitter & fluctuated spring-damped radial push
      cardsLayer.innerHTML = '';
      cards = [];
      let pCursor = Math.floor(Math.random() * PHOTOS.length);

      streams.forEach((st, sIdx) => {
        for (let slot = 0; slot < st.count; slot++) {
          const photoIdx = (pCursor + sIdx * 3) % PHOTOS.length;
          pCursor++;
          const p = PHOTOS[photoIdx];

          const el = document.createElement('div');
          el.className = 'photo-card';
          el.style.backgroundImage = `url("${SPRITE_DATA_URI}")`;
          el.style.backgroundPosition = `${(p.col / 4) * 100}% ${p.row * 100}%`;
          el.innerHTML = `<div class="card-tip">${p.label}</div>`;

          el.addEventListener('mouseenter', () => { if (!isSearching) hoveredStreamId = st.id; });
          el.addEventListener('mouseleave', () => { hoveredStreamId = null; });
          el.addEventListener('click', (e) => {
            e.stopPropagation();
            if (!isSearching) typewriteIntoComposer(p.prompt);
          });

          cardsLayer.appendChild(el);
          cards.push({
            el,
            stream: st,
            slot,
            slotJitter: rand(-0.018, 0.018),
            pushCur: 0,
            pushVel: 0,
            pushTargetMag: rand(12, 26),
            pushStiff: rand(135, 210),
            pushDamp: rand(12.5, 17.5),
            pushTilt: rand(-5.0, 5.0),
            pushDelayLeft: 0,
            drainStartT: 0
          });
        }
      });
    }

    // Compute bent Bezier arc starting at the 4 corners & gradually shifting trajectories REALLY slowly!
    // Strictly stays on the generous outer perimeter (NEVER goes deep into the center!)
    function getStreamCurve(st, W, H, dClock) {
      const cx = W / 2;
      const cy = H / 2;
      const isNarrow = W < 640;

      // Ultra-slow, meditative trajectory evolution (~1.7 deg/sec)
      const slowAngleOrbit = dClock * 0.030 * trajectoryDriftDir;
      const gentleWave = Math.sin(dClock * st.wobbleFreq + st.phaseSeed) * st.wobbleAmp;
      const theta = st.baseTheta + slowAngleOrbit + gentleWave;

      // Strict, generous elliptical perimeter matching the screen's aspect ratio (exact 4-corner framing!)
      const safeRx = Math.min(285, W * 0.34);
      const safeRy = isNarrow ? 150 : 148;
      const baseRx = Math.max(W * 0.45, safeRx + (isNarrow ? 88 : 132)) * st.depthFactor;
      const baseRy = Math.max(H * 0.44, safeRy + (isNarrow ? 84 : 114)) * st.depthFactor;

      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      // Anchor midpoint M right on the outer perimeter ellipse (at 4 corners initially!)
      const mx = cx + baseRx * cosT;
      const my = cy + baseRy * sinT;

      // Unit tangent T and outward normal N of the perimeter ellipse at angle theta
      const etx = -baseRx * sinT;
      const ety =  baseRy * cosT;
      const eLen = Math.hypot(etx, ety) || 1;
      const tx = etx / eLen;
      const ty = ety / eLen;
      const nx = ty;
      const ny = -tx;

      // Long curved arc extending cleanly off-screen (balanced for lush ~45% denser card rhythm + 1s warp!)
      const halfSpan = Math.max(W, H) * 0.62;
      const bow = (isNarrow ? 44 : 76) * st.bowFactor;
      const skew = st.skewFactor * halfSpan * 0.14;

      // Concave curve hugging the outer perimeter around center (passes cleanly through M at t = 0.5)
      const p0 = {
        x: mx - tx * (halfSpan + skew) - nx * (bow * 0.45),
        y: my - ty * (halfSpan + skew) - ny * (bow * 0.45)
      };
      const pc = {
        x: mx + nx * (bow * 0.45),
        y: my + ny * (bow * 0.45)
      };
      const p1 = {
        x: mx + tx * (halfSpan - skew) - nx * (bow * 0.45),
        y: my + ty * (halfSpan - skew) - ny * (bow * 0.45)
      };

      return { p0, pc, p1 };
    }

    // Continuous 360° radial center-pointing orientation (zero snaps as trajectories slowly drift!)
    function computeCenterPointingRotation(px, py, cx, cy) {
      return normAngle180(Math.atan2(cy - py, cx - px) * (180 / Math.PI) + 90);
    }

    // =========================================================================
    // 4. Engine State & DOM References
    // =========================================================================
    let currentTheme = 'light';
    let isChatFocused = false;
    let isSearching = false;
    let searchElapsed = 0;

    let focusBlend = 0;
    let typingPulse = 0;
    let hoveredStreamId = null;

    let driftClock = 0;
    let enterElapsed = 0;
    let haloAngle = 0;
    let autoTypeTimer = null;

    let phIdx = 0;
    let phTimer = null;

    const stageMat = document.getElementById('stageMat');
    const stage = document.getElementById('stage');
    const cardsLayer = document.getElementById('cardsLayer');
    const brandIconWrap = document.getElementById('brandIconWrap');
    const brandTitle = document.getElementById('brandTitle');
    const brandTagline = document.getElementById('brandTagline');
    const textboxPart = document.getElementById('textboxPart');
    const composerHalo = document.getElementById('composerHalo');
    const composerInner = document.getElementById('composerInner');
    const promptInput = document.getElementById('promptInput');
    const typedMirror = document.getElementById('typedMirror');
    const placeholderLayer = document.getElementById('placeholderLayer');
    const keystrokeBar = document.getElementById('keystrokeBar');
    const composerBar = document.getElementById('composerBar');
    const btnFind = document.getElementById('btnFind');
    const findInner = document.getElementById('findInner');
    const findingTextGroup = document.getElementById('findingTextGroup');
    const tagsWrap = document.getElementById('tagsWrap');
    const btnReset = _stub('btnReset');
    const morphSelect = _stub('morphSelect');
    const morphBadge = _stub('morphBadge');
    let selectedMorphId = 'V1';
    let t3Anims = [];

    // =========================================================================
    // 5. Kinetic Typography, Vietnamese Tags & Typing Ink Mirror
    // =========================================================================
    function buildBrandText() {
      const name = 'HomeSense';
      brandTitle.innerHTML = [...name].map((ch, i) => {
        const cls = i >= 4 ? 'k-char name-grad' : 'k-char';
        return `<span class="k-mask"><span class="${cls}" style="--d:${160 + i * 36}ms">${ch}</span></span>`;
      }).join('');

      const tag = 'Finding House 24/7';
      brandTagline.innerHTML = tag.split(' ').map((w, i) =>
        `<span class="k-mask"><span class="k-char" style="--d:${340 + i * 75}ms">${w}</span></span>`
      ).join(' ');
    }

    function buildVietnameseTags() {
      tagsWrap.innerHTML = VIET_TAGS.map((tg, i) => `
        <button type="button" data-idx="${i}" class="tag-pill k-pop" style="--d:${560 + i * 62}ms">
          ${tg.icon}
          <span>${tg.label}</span>
        </button>`).join('');

      tagsWrap.querySelectorAll('.tag-pill').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (isSearching) return;
          btn.classList.toggle('is-selected');
          btn.animate([
            { transform: 'scale(1, 1)' },
            { transform: 'scale(1.13, 0.84)', offset: 0.32, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
            { transform: 'scale(0.95, 1.08)', offset: 0.68, easing: 'ease-out' },
            { transform: 'scale(1, 1)' }
          ], { duration: 300 });
          const tg = VIET_TAGS[Number(btn.dataset.idx)];
          typewriteIntoComposer(tg.prompt);
        });
      });
    }

    function renderPlaceholderChars(text, withCaret = true) {
      const chars = [...text].map((ch, i) =>
        `<span class="ph-char" style="--d:${i * 17}ms">${ch === ' ' ? '&nbsp;' : ch}</span>`
      ).join('');
      placeholderLayer.innerHTML = `<span>${chars}${withCaret ? '<span class="ph-caret"></span>' : ''}</span>`;
    }

    function startPlaceholderCycle() {
      clearTimeout(phTimer);
      if (promptInput.value.length > 0 || isChatFocused || isSearching) return;
      renderPlaceholderChars(PLACEHOLDER_PHRASES[phIdx], true);
      const stayMs = 2700 + PLACEHOLDER_PHRASES[phIdx].length * 17;
      phTimer = _st(() => {
        if (isChatFocused || promptInput.value.length > 0 || isSearching) return;
        const spans = placeholderLayer.querySelectorAll('.ph-char');
        spans.forEach((sp, i) => {
          sp.style.setProperty('--d', `${i * 9}ms`);
          sp.classList.add('out');
        });
        phTimer = _st(() => {
          phIdx = (phIdx + 1) % PLACEHOLDER_PHRASES.length;
          startPlaceholderCycle();
        }, Math.min(440, spans.length * 9 + 180));
      }, stayMs);
    }

    function showFocusedPlaceholder() {
      clearTimeout(phTimer);
      if (promptInput.value.length === 0) {
        renderPlaceholderChars('Nhập yêu cầu tìm nhà...', false);
      }
    }

    let lastRenderedText = '';
    function syncTypedMirror() {
      const text = promptInput.value;
      let common = 0;
      const minLen = Math.min(lastRenderedText.length, text.length);
      while (common < minLen && lastRenderedText[common] === text[common]) common++;
      while (typedMirror.childNodes.length > common) typedMirror.removeChild(typedMirror.lastChild);
      for (let i = common; i < text.length; i++) {
        const ch = text[i];
        if (ch === ' ' || ch === '\n' || ch === '\t') {
          typedMirror.appendChild(document.createTextNode(ch));
        } else {
          const sp = document.createElement('span');
          sp.className = 'typed-ch';
          sp.textContent = ch;
          typedMirror.appendChild(sp);
        }
      }
      lastRenderedText = text;
      typedMirror.scrollTop = promptInput.scrollTop;
    }

    function syncComposerState() {
      syncTypedMirror();
      placeholderLayer.classList.toggle('is-hidden', promptInput.value.length > 0);
    }

    function triggerKeystrokePulse() {
      typingPulse = 1.0;
      keystrokeBar.classList.remove('fire');
      void keystrokeBar.offsetWidth;
      keystrokeBar.classList.add('fire');
    }

    function typewriteIntoComposer(text) {
      clearInterval(autoTypeTimer);
      promptInput.focus();
      setChatFocus(true);
      promptInput.value = '';
      syncComposerState();

      let pos = 0;
      autoTypeTimer = _si(() => {
        pos += 2;
        promptInput.value = text.slice(0, pos);
        triggerKeystrokePulse();
        syncComposerState();
        if (pos >= text.length) clearInterval(autoTypeTimer);
      }, 15);
    }

    // =========================================================================
    // 6. Focus Impact Push (Fluctuated Per-Card Tiny Outward Impulse!) + Slow-Mo
    // =========================================================================
    function setChatFocus(focused) {
      if (isSearching && focused) return;
      if (isChatFocused === focused) return;
      isChatFocused = focused;
      stage.classList.toggle('stage-focused', focused);

      if (focused) {
        // Snappy toon squash-puff on composer + fluctuated outward spring impulse on all 64 cards!
        composerHalo.animate([
          { transform: 'scale(1, 1)' },
          { transform: 'scale(1.028, 0.962)', offset: 0.28, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
          { transform: 'scale(0.994, 1.024)', offset: 0.66, easing: 'ease-out' },
          { transform: 'scale(1.014, 1.014)' }
        ], { duration: 340 });

        cards.forEach((c) => {
          // Fluctuate each card's push magnitude slightly on every click so it feels organic!
          c.pushTargetMag = rand(11, 27);
          c.pushTilt = rand(-5.5, 5.5);
          c.pushDelayLeft = rand(0.0, 0.065);
          // Give an initial outward kinetic kick so you feel the soft impact!
          c.pushVel += rand(115, 220);
        });

        showFocusedPlaceholder();
      } else {
        typingPulse = 0;
        cards.forEach((c) => {
          c.pushDelayLeft = rand(0.0, 0.04);
        });
        if (promptInput.value.length === 0 && !isSearching) startPlaceholderCycle();
      }
      syncComposerState();
    }

    // =========================================================================
    // 7. T3 ELASTIC TUG-OF-WAR SNAP + STAGGERED RECOIL & 1s WARP EXIT
    // =========================================================================
    function playT3TugOfWarSnap(token) {
      const barRect = composerBar.getBoundingClientRect();
      const stageRect = stage.getBoundingClientRect();
      const barW = barRect.width;
      const btnStartLeft = barW - 64;
      const btnCenterLeft = (barW - 164) / 2;
      const btnCenterY = barRect.top - stageRect.top + 31;
      const gapX = barRect.left - stageRect.left + (barW - 67);
      const stageMidX = barRect.left - stageRect.left + barW / 2;

      const trackT3 = (anim) => { t3Anims.push(anim); return anim; };

      // Tags do a playful anticipation-pop & zip out downwards
      tagsWrap.querySelectorAll('.tag-pill').forEach((pill, i) => {
        trackT3(pill.animate([
          { transform: 'translateY(0px) scale(1, 1)', opacity: 1 },
          { transform: 'translateY(-4px) scale(1.06, 0.90)', opacity: 1, offset: 0.28, easing: 'cubic-bezier(0.75, 0, 0.9, 0.25)' },
          { transform: 'translateY(18px) scale(0.78, 1.15)', opacity: 0 }
        ], { duration: 320, delay: i * 34, fill: 'forwards' }));
      });

      const startBtn = {
        left: `${btnStartLeft}px`,
        width: '64px',
        height: '62px',
        borderRadius: '9px 18px 18px 9px',
        boxShadow: '0 14px 30px -10px rgba(15, 23, 42, 0.34), 0 2px 8px rgba(15, 23, 42, 0.12)',
        transform: 'translate(0px, 0px) rotate(0deg) skewX(0deg) scale(1, 1)'
      };
      const endBtn = {
        left: `${btnCenterLeft}px`,
        width: '164px',
        height: '60px',
        borderRadius: '16px',
        boxShadow: '0 22px 46px -12px rgba(15, 23, 42, 0.42), 0 2px 10px rgba(15, 23, 42, 0.16)',
        transform: 'translate(0px, 0px) rotate(0deg) skewX(0deg) scale(1, 1)'
      };

      // Textbox jolts when hooked -> stretches taut right -> tape-measure snaps SOLID straight behind the dark button!
      trackT3(textboxPart.animate([
        { transform: 'translateX(0px) scale(1, 1) skewX(0deg)', right: '70px', opacity: 1 },
        { transform: 'translateX(-8px) scale(0.97, 1.05) skewX(3deg)', right: '74px', opacity: 1, offset: 0.18, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
        { transform: 'translateX(12px) scale(1.06, 0.84) skewX(-6deg)', right: '52px', opacity: 1, offset: 0.44, easing: 'cubic-bezier(0.86, 0, 0.14, 1)' },
        { transform: 'translateX(20px) scale(0.18, 0.74) skewX(-16deg)', right: '34px', opacity: 1, offset: 0.84 },
        { transform: 'translateX(12px) scale(0.05, 0.56) skewX(0deg)', right: '30px', opacity: 1, offset: 0.94 },
        { transform: 'translateX(12px) scale(0.04, 0.50) skewX(0deg)', right: '30px', opacity: 0 }
      ], { duration: 500, fill: 'forwards' }));

      schedule(() => spawnTensionTicks(gapX + 12, btnCenterY, token, 1), 210, token);
      schedule(() => spawnImpactBurst(stageMidX, btnCenterY + 20, token, 6), 640, token);

      // Button hops left to hook -> yanks right stretching textbox taut -> slingshots to center & skids to stop!
      btnFind.classList.add('is-busy');
      trackT3(btnFind.animate([
        startBtn,
        {
          ...startBtn,
          left: `${btnStartLeft - 10}px`,
          transform: 'translate(0px, 0px) rotate(-6deg) skewX(6deg) scale(0.92, 1.10)',
          offset: 0.14, easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
        },
        {
          ...startBtn,
          left: `${btnStartLeft + 14}px`,
          transform: 'translate(0px, 2px) rotate(6deg) skewX(-9deg) scale(1.06, 0.90)',
          offset: 0.34, easing: 'cubic-bezier(0.82, 0, 0.18, 1)'
        },
        {
          ...endBtn,
          left: `${btnCenterLeft - 16}px`,
          width: '182px',
          transform: 'translate(0px, -2px) rotate(-2deg) skewX(12deg) scale(1.04, 0.88)',
          offset: 0.68, easing: 'cubic-bezier(0.22, 1.25, 0.36, 1)'
        },
        {
          ...endBtn,
          left: `${btnCenterLeft + 7}px`,
          width: '154px',
          transform: 'translate(0px, 1px) rotate(2deg) skewX(-6deg) scale(0.95, 1.07)',
          offset: 0.85, easing: 'ease-out'
        },
        endBtn
      ], { duration: 920, fill: 'forwards' }));

      schedule(() => {
        findInner.classList.add('has-gap');
        findingTextGroup.classList.add('is-open');
      }, 520, token);
    }

    function startFindingSequence() {
      if (isSearching) {
        resetFromFinding(true);
        return;
      }

      clearInterval(autoTypeTimer);
      promptInput.blur();
      isChatFocused = false;
      stage.classList.remove('stage-focused');

      // Staggered departure delays across all 8 4-edge streams
      const shuffledDelays = [0.00, 0.08, 0.16, 0.25, 0.34, 0.42, 0.50, 0.58]
        .sort(() => Math.random() - 0.5);

      streams.forEach((st, i) => {
        st.searchDelay = shuffledDelays[i % shuffledDelays.length];
        st.warpPeak = rand(23.5, 29.5);
        st.warpBlend = 0;
        st.isDraining = false;
        st.drainOffset = 0;
        st.warpDir = st.dir;
      });

      morphToken++;
      const token = morphToken;

      isSearching = true;
      searchElapsed = 0;
      {
        const sr = stage.getBoundingClientRect(), br = btnFind.getBoundingClientRect();
        hooks.onStart?.({ x: br.left + br.width / 2 - sr.left, y: br.top + br.height / 2 - sr.top, query: promptInput.value.trim() });
      }
      btnReset.classList.remove('hidden');

      stage.classList.add('stage-searching');
      playT3TugOfWarSnap(token);

      // After every stream has recoiled, blasted at warp for ~1s, and flown off-screen -> Pin Morph -> Grid Map!
      const q = promptInput.value.trim();
      mapQueryText.textContent = q ? q : 'Khu vực Hoàng Mai · 5–8 triệu';
      schedule(() => startPinMorphSequence(token), 2750, token);
    }

    function resetFromFinding(withEntrance = true) {
      if (isSearching) hooks.onCancel?.();
      stage.classList.remove('stage-handoff');
      teardownMapSequence();
      t3Anims.forEach(a => { try { a.cancel(); } catch (e) {} });
      t3Anims = [];
      btnFind.classList.remove('is-busy');
      btnFind.style.cssText = '';
      textboxPart.style.cssText = '';
      findInner.classList.remove('has-gap');
      findingTextGroup.classList.remove('is-open');
      tagsWrap.querySelectorAll('.tag-pill').forEach(el => { el.style.cssText = ''; });

      isSearching = false;
      searchElapsed = 0;
      driftClock = 0; // Return cleanly to initial 4-edge starting formation!
      stage.classList.remove('stage-searching');
      btnReset.classList.add('hidden');

      streams.forEach(st => {
        st.isDraining = false;
        st.drainOffset = 0;
        st.warpBlend = 0;
        st.curVel = st.dir;
      });

      if (withEntrance) replayEntrance();
    }

    // =========================================================================
    // 8. Entrance Choreography & Unified 60fps Physics Loop
    // =========================================================================
    function replayEntrance() {
      enterElapsed = 0;
      stage.classList.remove('is-revealed');
      buildBrandText();
      buildVietnameseTags();

      clearTimeout(phTimer);
      placeholderLayer.innerHTML = '';
      if (!isChatFocused && promptInput.value.length === 0 && !isSearching) {
        phTimer = _st(() => startPlaceholderCycle(), 720);
      }

      void stage.offsetWidth;
      _raf(() => stage.classList.add('is-revealed'));
    }

    function updateThemeButtons() {
      const onCls = 'bg-[var(--primary)] text-[var(--primary-foreground)]';
      const offCls = 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]';
      _stub('themeLight').className = `px-2.5 py-1 rounded-md font-medium transition cursor-pointer ${currentTheme === 'light' ? onCls : offCls}`;
      _stub('themeDark').className = `px-2.5 py-1 rounded-md font-medium transition cursor-pointer ${currentTheme === 'dark' ? onCls : offCls}`;
    }

    function getScatterSeed(i, total, W, H) {
      const cx = W / 2, cy = H / 2;
      const angle = (i / Math.max(1, total)) * Math.PI * 2 + 0.35;
      const r = 42 + (i % 4) * 24;
      return {
        x: cx + Math.cos(angle) * r - 37,
        y: cy + Math.sin(angle) * r - 46,
        rot: (i % 2 === 0 ? -1 : 1) * (28 + (i % 7) * 5),
        scale: 0.12,
        opacity: 0.12,
        blur: 3
      };
    }

    // 60fps Engine: Organic Time-Shifting Curved Streams + Center-Pointing Rotation
    //             + Fluctuated Spring Impact Push + Staggered 1s Warp & Drain-Out!
    let lastTime = performance.now();
    function tick(now) {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      enterElapsed += dt;
      typingPulse = Math.max(0, typingPulse - dt * 1.9);

      const targetFocus = (isChatFocused && !isSearching) ? 1 : 0;
      focusBlend += (targetFocus - focusBlend) * Math.min(1, dt * (isChatFocused ? 5.2 : 4.0));

      // Trajectory angle drifts VERY slowly over time (and slows down in slow-mo on focus, freezes angle during warp exit!)
      if (!isSearching) {
        driftClock += dt * lerp(1.0, 0.12, focusBlend);
      }

      if (focusBlend > 0.01 || isSearching) {
        haloAngle = (haloAngle + dt * (isSearching ? 155 : 64)) % 360;
        composerHalo.style.setProperty('--halo-angle', `${haloAngle.toFixed(1)}deg`);
        btnFind.style.setProperty('--halo-angle', `${haloAngle.toFixed(1)}deg`);
      }

      const W = stage.clientWidth;
      const H = stage.clientHeight;
      const cx = W / 2;
      const cy = H / 2;
      const isNarrow = W < 640;
      const cardW = 74;
      const cardH = 92;

      // 1. Update Stream Velocities, Organic Direction Shifts, and Staggered Warp Phases
      if (isSearching) {
        searchElapsed += dt;

        streams.forEach(st => {
          const localT = searchElapsed - st.searchDelay;

          if (localT < 0) {
            // Waiting for this stream's staggered turn — slight anticipation ramp!
            const preMult = 1.0 + clamp01(searchElapsed / Math.max(0.05, st.searchDelay)) * 0.65;
            st.curVel += (st.warpDir * preMult - st.curVel) * Math.min(1, dt * 4.5);
            st.warpBlend = lerp(st.warpBlend || 0, 0.15, Math.min(1, dt * 3));
            st.phase += dt * st.baseSpeed * st.curVel;
            return;
          }

          // Smoothly pivot cards from center-pointing -> their OWN forward flight exit direction!
          st.warpBlend = clamp01((st.warpBlend || 0) + dt * 3.4);

          // Stage 0 (0.00s -> 0.13s): Snappy toon anticipation pullback (brief recoil before blasting forward!)
          // Stage A (0.13s -> 0.40s): "Accelerate a bit" (1.4x -> 7.2x smoothly)
          // Stage B (0.40s -> 1.44s): "Goes REALLY FAST for ~1 full second" (7.2x -> 24x..30x!)
          // Stage C (>= 1.44s):       "All goes out" (blasts straight off end of long curved track!)
          if (localT < 0.13) {
            const u = localT / 0.13;
            const recoil = Math.sin(u * Math.PI) * -0.85;
            st.curVel = st.warpDir * lerp(0.8, recoil, smoothstep(0, 0.5, u));
            st.phase += dt * st.baseSpeed * st.curVel;
          } else if (localT < 0.40) {
            const u = (localT - 0.13) / 0.27;
            const speedMag = lerp(1.4, 7.2, u * u);
            st.curVel = st.warpDir * speedMag;
            st.phase += dt * st.baseSpeed * st.curVel;
          } else if (localT < 1.44) {
            const u = (localT - 0.40) / 1.04;
            // Rapidly surge into blazing warp & keep building speed through the full 1s rush!
            const surge = smoothstep(0, 0.24, u);
            const speedMag = lerp(7.2, st.warpPeak * 0.85, surge) + u * (st.warpPeak * 0.28);
            st.curVel = st.warpDir * speedMag;
            st.phase += dt * st.baseSpeed * st.curVel;
          } else {
            if (!st.isDraining) {
              st.isDraining = true;
              st.drainOffset = 0;
              cards.forEach(c => {
                if (c.stream === st) {
                  c.drainStartT = mod1((c.slot / st.count) + c.slotJitter + st.phase);
                }
              });
            }
            // Keep accelerating rapidly off the end of the screen!
            const drainSpeed = st.baseSpeed * (st.warpPeak * 1.40);
            st.drainOffset += dt * drainSpeed * st.warpDir;
          }
        });
      } else {
        // Steady flow direction (never flips/reverses!) while the trajectories themselves slowly shift angles!
        const slowMoMag = lerp(0.12, 0.05, typingPulse);

        streams.forEach(st => {
          const speedMult = isChatFocused
            ? slowMoMag
            : (hoveredStreamId === st.id ? 0.14 : 1.0);

          const targetVel = st.dir * speedMult;
          const inertia = isChatFocused ? 5.0 : 3.4;
          st.curVel += (targetVel - st.curVel) * Math.min(1, dt * inertia);
          st.phase += dt * st.baseSpeed * st.curVel * HERO_FLOW_SPEED;
        });
      }

      // Precompute slowly evolving curved Bezier geometry for each stream this frame
      const streamCurves = new Map();
      streams.forEach(st => {
        streamCurves.set(st.id, getStreamCurve(st, W, H, driftClock));
      });

      // 2. Position & Orient Every Single Card!
      const total = cards.length;
      cards.forEach((c, i) => {
        const st = c.stream;
        const isBack = st.layer === 'back';
        const curve = streamCurves.get(st.id);

        // Evaluate progress t along the long curved Bezier path
        let t;
        if (isSearching && st.isDraining) {
          t = c.drainStartT + st.drainOffset;
        } else {
          t = mod1((c.slot / st.count) + c.slotJitter + st.phase);
        }

        // Completely scrolled off either end of the screen!
        if (t < -0.06 || t > 1.06) {
          c.el.style.opacity = '0';
          c.el.style.pointerEvents = 'none';
          return;
        }

        // Curved position along bent arc (unclamped so draining cards fly straight off-screen!)
        const pt = quadBezier(curve.p0, curve.pc, curve.p1, t);

        // Update spring-damped radial push impact (tiny, fluctuated per image!)
        if (c.pushDelayLeft > 0) {
          c.pushDelayLeft = Math.max(0, c.pushDelayLeft - dt);
        } else {
          const pushGoal = (isChatFocused && !isSearching) ? c.pushTargetMag : 0;
          const force = (pushGoal - c.pushCur) * c.pushStiff;
          c.pushVel = (c.pushVel + force * dt) * Math.exp(-c.pushDamp * dt);
          c.pushCur += c.pushVel * dt;
        }

        // Radial unit vector outward from center (cx, cy) -> (pt.x, pt.y)
        const rdx = pt.x - cx;
        const rdy = pt.y - cy;
        const rLen = Math.hypot(rdx, rdy) || 1;
        const ux = rdx / rLen;
        const uy = rdy / rLen;

        const px = pt.x + ux * c.pushCur;
        const py = pt.y + uy * c.pushCur;

        // Orientation:
        // - Hero state: curves around and points straight into the center!
        // - Find warp acceleration: pivots cleanly to point along its OWN travel exit direction!
        const pushRatio = clamp01(c.pushCur / Math.max(1, c.pushTargetMag));
        const radialRot = computeCenterPointingRotation(px, py, cx, cy) + c.pushTilt * pushRatio * 0.45;
        let finalTargetRot = radialRot;
        let stretchX = 1.0;
        let stretchY = 1.0;

        if (isSearching && (st.warpBlend || 0) > 0.001) {
          const vx = pt.tx * (st.warpDir || 1);
          const vy = pt.ty * (st.warpDir || 1);
          const travelRot = normAngle180(Math.atan2(vy, vx) * (180 / Math.PI) + 90);
          finalTargetRot = lerpAngle(radialRot, travelRot, smoothstep(0, 1, st.warpBlend));

          // Subtle aerodynamic elongation along flight axis at blazing hyperspeed!
          const speedBoost = clamp01((Math.abs(st.curVel) - 4.0) / 22.0);
          stretchY = 1 + speedBoost * 0.16;
          stretchX = 1 - speedBoost * 0.07;
        }

        // Smooth edge fade at the far off-screen ends of the long curve
        const edgeFade = smoothstep(0.0, 0.11, t) * smoothstep(1.0, 0.89, t);

        const baseScale = isNarrow ? 0.70 : 0.92;
        const layerScale = isBack ? 0.74 : 1.0;
        const focusDim = isSearching ? 1.0 : lerp(1.0, 0.74, focusBlend);
        const speedNorm = clamp01((Math.abs(st.curVel) - 2.5) / 22.0);
        const warpBlur = isSearching ? speedNorm * 2.2 : 0;
        const focusBlur = isSearching ? 0 : focusBlend * 1.15;

        const targetScale = baseScale * layerScale * (0.84 + 0.16 * edgeFade) * lerp(1, 0.97, focusBlend);
        const targetOpacity = (isBack ? (isNarrow ? 0.24 : 0.52) : (isNarrow ? 0.62 : 0.98)) * edgeFade * focusDim;
        const targetBlur = (isBack ? 1.8 : 0) + (1 - edgeFade) * 1.8 + focusBlur + warpBlur;

        // Spring bloom entrance
        const stagger = i * 0.018;
        const rawEnter = clamp01((enterElapsed - stagger) / 0.85);
        const eT = easeOutBack(rawEnter);
        const eOp = smoothstep(0, 0.55, rawEnter);

        const seed = getScatterSeed(i, total, W, H);
        const x = lerp(seed.x, px - cardW / 2, eT);
        const y = lerp(seed.y, py - cardH / 2, eT);
        const rot = lerpAngle(seed.rot, finalTargetRot, clamp01(eT));
        const scale = lerp(seed.scale, targetScale, eT);
        const opacity = lerp(seed.opacity, targetOpacity, eOp);
        const blur = lerp(seed.blur, targetBlur, eOp);

        const isHovered = !isSearching && c.el.matches(':hover') && opacity > 0.20;
        const finalScaleX = (isHovered ? scale * 1.18 : scale) * stretchX;
        const finalScaleY = (isHovered ? scale * 1.18 : scale) * stretchY;
        const finalRot = isHovered ? 0 : rot;

        c.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${finalRot.toFixed(1)}deg) scale(${finalScaleX.toFixed(3)}, ${finalScaleY.toFixed(3)})`;
        c.el.style.opacity = opacity.toFixed(3);
        c.el.style.filter = blur > 0.08 ? `blur(${blur.toFixed(1)}px)` : 'blur(0px)';
        c.el.style.zIndex = isBack ? 6 : 16;
        c.el.style.pointerEvents = (!isSearching && opacity > 0.18) ? 'auto' : 'none';
      });

      _raf(tick);
    }

    // =========================================================================
    // 9. Event Wiring
    // =========================================================================
    composerInner.addEventListener('mousedown', (e) => {
      if (isSearching || btnFind.contains(e.target)) return;
      if (e.target !== promptInput) {
        e.preventDefault();
        promptInput.focus();
        setChatFocus(true);
      }
    });

    promptInput.addEventListener('focus', () => setChatFocus(true));
    promptInput.addEventListener('blur', () => setChatFocus(false));
    promptInput.addEventListener('scroll', () => { typedMirror.scrollTop = promptInput.scrollTop; });
    promptInput.addEventListener('input', () => {
      triggerKeystrokePulse();
      syncComposerState();
    });
    promptInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        promptInput.blur();
        setChatFocus(false);
      } else if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        startFindingSequence();
      }
    });

    _won('keydown', (e) => {
      if (e.key === 'Escape' && isSearching) resetFromFinding(true);
    });

    stage.addEventListener('mousedown', (e) => {
      if (isSearching) return;
      if (!composerBar.contains(e.target) && !e.target.closest('.photo-card') && !e.target.closest('.tag-pill')) {
        if (isChatFocused) {
          promptInput.blur();
          setChatFocus(false);
        }
      }
    });

    btnFind.addEventListener('mousedown', (e) => e.preventDefault());
    btnFind.addEventListener('click', (e) => {
      e.stopPropagation();
      startFindingSequence();
    });

    brandIconWrap.addEventListener('click', (e) => {
      e.stopPropagation();
      if (isSearching) resetFromFinding(true);
    });

    btnReset.addEventListener('click', () => resetFromFinding(true));

    _stub('btnShuffle').addEventListener('click', () => {
      if (isSearching) resetFromFinding(false);
      promptInput.blur();
      setChatFocus(false);
      driftClock = 0;
      createOrganicStreams(true);
      replayEntrance();
    });

    _stub('btnReplay').addEventListener('click', () => {
      if (isSearching) resetFromFinding(true);
      else {
        promptInput.blur();
        setChatFocus(false);
        driftClock = 0;
        createOrganicStreams(false);
        replayEntrance();
      }
    });

    _stub('themeLight').addEventListener('click', () => {
      currentTheme = 'light';
      stageMat.classList.remove('stage-dark');
      stageMat.classList.add('stage-light');
      updateThemeButtons();
    });
    _stub('themeDark').addEventListener('click', () => {
      currentTheme = 'dark';
      stageMat.classList.remove('stage-light');
      stageMat.classList.add('stage-dark');
      updateThemeButtons();
    });

    morphSelect.addEventListener('change', () => {
      selectedMorphId = morphSelect.value;
      morphBadge.textContent = selectedMorphId;
    });

    _won('resize', () => {
      if (isSearching) resetFromFinding(false);
    });

    // =========================================================================
    // 10. DROPLET -> MARKER -> RADIAL MAP REVEAL (OpenStreetMap via Leaflet)
    // =========================================================================
    const MAP_DATA_URI = "./img/hero-map.jpg";
    // Static OSM snapshot of Hoàng Mai, Hà Nội (zoom 16 tiles, © OpenStreetMap contributors)
    const MAP_BOUNDS = [[20.9614396140968, 105.831298828125], [20.9922142508861, 105.875244140625]];
    const BEST_HOME = { lat: 20.98103, lng: 105.85810 };
    const OTHER_HOMES = [
      { lat: 20.98560, lng: 105.85362, price: '6,8tr' },
      { lat: 20.98460, lng: 105.86672, price: '9,2tr' },
      { lat: 20.97939, lng: 105.84761, price: '5,9tr' },
      { lat: 20.97318, lng: 105.86822, price: '8,1tr' },
      { lat: 20.98981, lng: 105.85126, price: '7,0tr' }
    ];

    const mapLayer = document.getElementById('mapLayer');
    const mapCurtain = document.getElementById('mapCurtain');
    const morphActor = document.getElementById('morphActor');
    const fxLayer = document.getElementById('fxLayer');
    const pinOverlay = document.getElementById('pinOverlay');
    const rouletteReel = document.getElementById('rouletteReel');
    const mapUi = _stub('mapUi');
    const mapQueryText = _stub('mapQueryText');
    const resultPhoto = _stub('resultPhoto');

    resultPhoto.style.setProperty('--sprite', `url("${SPRITE_DATA_URI}")`);
    resultPhoto.style.backgroundPosition = `${(3 / 4) * 100}% 0%`;

    let leafletMap = null;
    let bestMarker = null;
    let priceMarkers = [];
    let seqTimers = [];
    let runningAnims = [];
    let morphToken = 0;

    function schedule(fn, ms, token) {
      const id = _st(() => {
        if (token === undefined || token === morphToken) fn();
      }, ms);
      seqTimers.push(id);
      return id;
    }
    function track(anim) {
      runningAnims.push(anim);
      return anim;
    }

    function fxInkColor() {
      return currentTheme === 'dark' ? '#e2e8f0' : '#0f172a';
    }

    // Graphic Motion Ticks for T3 Tug-of-War & Morph Bursts (Zero Rounded Waves!)
    function spawnTensionTicks(x, y, token, dir = 1) {
      if (token !== morphToken) return;
      const svgNS = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(svgNS, 'svg');
      svg.setAttribute('class', 'w-full h-full');
      fxLayer.appendChild(svg);

      const ink = fxInkColor();
      const angles = dir > 0 ? [-55, -20, 20, 55] : [125, 160, 200, 235];
      angles.forEach((deg, idx) => {
        const rad = deg * Math.PI / 180;
        const line = document.createElementNS(svgNS, 'line');
        line.setAttribute('x1', '8'); line.setAttribute('y1', '0');
        line.setAttribute('x2', '18'); line.setAttribute('y2', '0');
        line.setAttribute('stroke', idx % 2 === 0 ? ink : '#4686f4');
        line.setAttribute('stroke-width', '2');
        line.setAttribute('stroke-linecap', 'round');
        svg.appendChild(line);

        track(line.animate([
          { transform: `translate(${x}px, ${y}px) rotate(${deg}deg) scaleX(0.2)`, opacity: 0 },
          { transform: `translate(${x + Math.cos(rad) * 10}px, ${y + Math.sin(rad) * 10}px) rotate(${deg}deg) scaleX(1.2)`, opacity: 0.95, offset: 0.4, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
          { transform: `translate(${x + Math.cos(rad) * 24}px, ${y + Math.sin(rad) * 24}px) rotate(${deg}deg) scaleX(0.15)`, opacity: 0 }
        ], { duration: 260, fill: 'forwards' }));
      });
    }

    function spawnImpactBurst(x, y, token, count = 6) {
      if (token !== morphToken) return;
      const svgNS = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(svgNS, 'svg');
      svg.setAttribute('class', 'w-full h-full');
      fxLayer.appendChild(svg);

      const ink = fxInkColor();
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + 0.25;
        const deg = ang * 180 / Math.PI;
        const line = document.createElementNS(svgNS, 'line');
        line.setAttribute('x1', '12'); line.setAttribute('y1', '0');
        line.setAttribute('x2', '24'); line.setAttribute('y2', '0');
        line.setAttribute('stroke', i % 2 === 0 ? ink : '#4686f4');
        line.setAttribute('stroke-width', '2');
        line.setAttribute('stroke-linecap', 'round');
        svg.appendChild(line);

        track(line.animate([
          { transform: `translate(${x}px, ${y}px) rotate(${deg}deg) scaleX(0.2)`, opacity: 0 },
          { transform: `translate(${x + Math.cos(ang) * 12}px, ${y + Math.sin(ang) * 12}px) rotate(${deg}deg) scaleX(1.25)`, opacity: 0.92, offset: 0.38, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
          { transform: `translate(${x + Math.cos(ang) * 28}px, ${y + Math.sin(ang) * 28}px) rotate(${deg}deg) scaleX(0.1)`, opacity: 0 }
        ], { duration: 280, fill: 'forwards' }));
      }
    }

    // Segmented Graphic Charge Wave (contracts during anticipation WAIT, snaps accent ticks on POP!)
    function spawnChargeBurst(x, y, delayMs, token) {
      schedule(() => {
        const svgNS = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(svgNS, 'svg');
        svg.setAttribute('class', 'w-full h-full');
        fxLayer.appendChild(svg);

        const ink = fxInkColor();
        for (let k = 0; k < 3; k++) {
          const arc = document.createElementNS(svgNS, 'circle');
          arc.setAttribute('cx', String(x));
          arc.setAttribute('cy', String(y));
          arc.setAttribute('r', '26');
          arc.setAttribute('fill', 'none');
          arc.setAttribute('stroke', k === 0 ? '#4686f4' : ink);
          arc.setAttribute('stroke-width', '1.8');
          arc.setAttribute('stroke-linecap', 'round');
          arc.setAttribute('stroke-dasharray', '14 40');
          arc.style.transformOrigin = `${x}px ${y}px`;
          svg.appendChild(arc);

          const startRot = k * 120 + 18;
          track(arc.animate([
            { transform: `rotate(${startRot}deg) scale(1.65)`, opacity: 0 },
            { transform: `rotate(${startRot + 35}deg) scale(0.95)`, opacity: 0.78, offset: 0.55, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
            { transform: `rotate(${startRot + 70}deg) scale(0.32)`, opacity: 0.95, offset: 0.88, easing: 'cubic-bezier(0.75, 0, 0.9, 0.25)' },
            { transform: `rotate(${startRot + 90}deg) scale(0.15)`, opacity: 0 }
          ], { duration: 240, fill: 'forwards' }));
        }

        const ticks = 6;
        for (let i = 0; i < ticks; i++) {
          const ang = (i / ticks) * Math.PI * 2 - Math.PI / 6;
          const deg = (ang * 180) / Math.PI;
          const line = document.createElementNS(svgNS, 'line');
          line.setAttribute('x1', '14'); line.setAttribute('y1', '0');
          line.setAttribute('x2', '25'); line.setAttribute('y2', '0');
          line.setAttribute('stroke', i % 2 === 0 ? ink : '#4686f4');
          line.setAttribute('stroke-width', '2');
          line.setAttribute('stroke-linecap', 'round');
          svg.appendChild(line);

          track(line.animate([
            { transform: `translate(${x}px, ${y}px) rotate(${deg}deg) scaleX(0.2)`, opacity: 0 },
            { transform: `translate(${x + Math.cos(ang) * 14}px, ${y + Math.sin(ang) * 14}px) rotate(${deg}deg) scaleX(1.25)`, opacity: 0.95, offset: 0.35, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
            { transform: `translate(${x + Math.cos(ang) * 28}px, ${y + Math.sin(ang) * 28}px) rotate(${deg}deg) scaleX(0.15)`, opacity: 0 }
          ], { duration: 280, delay: 190, fill: 'forwards' }));
        }
      }, delayMs, token);
    }

    function spawnLandingPopFx(x, y, token) {
      if (token !== morphToken) return;
      const svgNS = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(svgNS, 'svg');
      svg.setAttribute('class', 'w-full h-full');
      fxLayer.appendChild(svg);

      const ink = fxInkColor();
      [-155, -130, -50, -25].forEach((deg, idx) => {
        const rad = (deg * Math.PI) / 180;
        const line = document.createElementNS(svgNS, 'line');
        line.setAttribute('x1', '12'); line.setAttribute('y1', '0');
        line.setAttribute('x2', '21'); line.setAttribute('y2', '0');
        line.setAttribute('stroke', idx % 2 === 0 ? ink : '#4686f4');
        line.setAttribute('stroke-width', '2');
        line.setAttribute('stroke-linecap', 'round');
        svg.appendChild(line);

        track(line.animate([
          { transform: `translate(${x}px, ${y}px) rotate(${deg}deg) scaleX(0.2)`, opacity: 0 },
          { transform: `translate(${x + Math.cos(rad) * 10}px, ${y + Math.sin(rad) * 10}px) rotate(${deg}deg) scaleX(1.1)`, opacity: 0.9, offset: 0.4, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
          { transform: `translate(${x + Math.cos(rad) * 22}px, ${y + Math.sin(rad) * 22}px) rotate(${deg}deg) scaleX(0.1)`, opacity: 0 }
        ], { duration: 280, delay: 140, fill: 'forwards' }));
      });
    }

    function ensureMap() {
      if (leafletMap || typeof L === 'undefined') return;
      leafletMap = L.map('leafletMap', {
        zoomControl: false,
        attributionControl: true,
        minZoom: 15,
        maxZoom: 17,
        zoomSnap: 0.25,
        fadeAnimation: false
      });
      leafletMap.attributionControl.setPrefix(false);
      L.imageOverlay(MAP_DATA_URI, MAP_BOUNDS, {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a> contributors'
      }).addTo(leafletMap);
      L.control.zoom({ position: 'bottomright' }).addTo(leafletMap);
      leafletMap.setView([BEST_HOME.lat, BEST_HOME.lng], 16, { animate: false });
    }

    // Positions the map so BEST_HOME lands directly under stage point (px, py)
    function placeMapAt(px, py) {
      ensureMap();
      if (!leafletMap) return;
      leafletMap.invalidateSize({ animate: false });
      leafletMap.setMaxBounds(null);
      leafletMap.setView([BEST_HOME.lat, BEST_HOME.lng], 16, { animate: false });
      const W = stage.clientWidth, H = stage.clientHeight;
      leafletMap.panBy([W / 2 - px, H / 2 - py], { animate: false });
    }

    // IMMEDIATE TOUCHDOWN SQUASH + CHARGED HOLD + POP-UP + EMBEDDED DOWNWARD HOUSE ROULETTE
    function triggerImmediateTouchdown(cx, cy, token, onReadyForMap, entryY = -12) {
      if (token !== morphToken || !isSearching) return;
      morphActor.classList.remove('is-live');

      pinOverlay.style.left = `${cx - 23}px`;
      pinOverlay.style.top = `${cy - 55}px`;
      pinOverlay.classList.add('is-live');

      spawnLandingPopFx(cx, cy, token);
      track(pinOverlay.animate([
        { transform: `translateY(${entryY}px) scale(0.92, 1.12)`, easing: 'cubic-bezier(0.55, 0, 0.85, 0.35)' },
        { transform: 'translateY(4px) scale(1.26, 0.72)',         offset: 0.18, easing: 'ease-in-out' },
        { transform: 'translateY(5px) scale(1.30, 0.68)',         offset: 0.32, easing: 'cubic-bezier(0.12, 0.92, 0.28, 1)' },
        { transform: 'translateY(-16px) scale(0.86, 1.18)',       offset: 0.58, easing: 'cubic-bezier(0.45, 0, 0.25, 1)' },
        { transform: 'translateY(2px) scale(1.07, 0.94)',         offset: 0.80, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
        { transform: 'translateY(0px) scale(1, 1)' }
      ], { duration: 620, fill: 'forwards' }));

      const sh = pinOverlay.querySelector('.hs-pin-shadow');
      if (sh) {
        track(sh.animate([
          { transform: 'scale(0.65)', opacity: 0.45 },
          { transform: 'scale(1.40)', opacity: 1.0,  offset: 0.18 },
          { transform: 'scale(1.48)', opacity: 1.0,  offset: 0.32 },
          { transform: 'scale(0.56)', opacity: 0.38, offset: 0.58 },
          { transform: 'scale(1.08)', opacity: 0.92, offset: 0.80 },
          { transform: 'scale(1.0)',  opacity: 0.9 }
        ], { duration: 620, fill: 'forwards' }));
      }

      // Downward-spinning House Roulette inside the pin head!
      track(rouletteReel.animate([
        { transform: 'translateY(-130px)', filter: 'blur(0px)' },
        { transform: 'translateY(-76px)',  filter: 'blur(1.1px)', offset: 0.26, easing: 'linear' },
        { transform: 'translateY(-20px)',  filter: 'blur(0.7px)', offset: 0.56, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
        { transform: 'translateY(4.5px)',  filter: 'blur(0px)',   offset: 0.78, easing: 'cubic-bezier(0.3, 0, 0.2, 1)' },
        { transform: 'translateY(-1.5px)', filter: 'blur(0px)',   offset: 0.90 },
        { transform: 'translateY(0px)',    filter: 'blur(0px)' }
      ], { duration: 640, fill: 'forwards' }));

      // Architectural Grid Tiles erupt outward right on the squash-release beat!
      schedule(onReadyForMap, 210, token);
    }

    // 5 KEPT EXPRESSIVE PIN MORPH OPTIONS: V1, V2, V4, V5, V8
    function startPinMorphSequence(token) {
      if (token !== morphToken || !isSearching) return;

      const stageRect = stage.getBoundingClientRect();
      const btnRect = btnFind.getBoundingClientRect();
      const cx = btnRect.left + btnRect.width / 2 - stageRect.left;
      const cy = btnRect.top + btnRect.height / 2 - stageRect.top;


      stage.classList.add('stage-morphing');
      fxLayer.innerHTML = '';

      morphActor.style.left = `${cx}px`;
      morphActor.style.top = `${cy}px`;
      morphActor.classList.add('is-live');

      const id = selectedMorphId;
      const onReadyForMap = () => {
        if (token !== morphToken || !isSearching) return;
        stage.classList.add('stage-handoff');
        hooks.onReveal?.({ x: cx, y: cy });
        runArchitecturalGridTiles(cx, cy, token, () => hooks.onDone?.({ x: cx, y: cy }));
      };

      const startFrame = {
        width: '164px', height: '60px', marginLeft: '-82px', marginTop: '-30px',
        borderRadius: '16px 16px 16px 16px',
        border: '1.5px solid rgba(255,255,255,0.20)',
        transform: 'translate(0px, 0px) rotate(0deg) skewX(0deg) scale(1, 1)'
      };
      const arrivePinFrame = {
        width: '46px', height: '46px', marginLeft: '-23px', marginTop: '-55px',
        borderRadius: '50% 50% 50% 0%',
        border: '2.5px solid #ffffff',
        transform: 'translate(0px, -12px) rotate(-45deg) skewX(0deg) scale(0.92, 1.12)'
      };

      // V1 · Anticipation Whip-Squeeze -> Charge Hold -> Immediate Pin Squash & Pop
      if (id === 'V1') {
        track(morphActor.animate([
          startFrame,
          {
            width: '180px', height: '64px', marginLeft: '-90px', marginTop: '-32px',
            borderRadius: '20px 14px 20px 14px', border: '1.5px solid rgba(255,255,255,0.22)',
            transform: 'translate(0px, -2px) rotate(-2.5deg) skewX(4deg) scale(1.03, 1.03)',
            offset: 0.20, easing: 'cubic-bezier(0.78, 0, 0.22, 1)'
          },
          {
            width: '22px', height: '74px', marginLeft: '-11px', marginTop: '-37px',
            borderRadius: '14px', border: '1.5px solid rgba(255,255,255,0.2)',
            transform: 'translate(2px, -4px) rotate(6deg) skewX(-8deg) scale(1, 1)',
            offset: 0.36, easing: 'cubic-bezier(0.8, 0, 0.2, 1)'
          },
          {
            width: '18px', height: '14px', marginLeft: '-9px', marginTop: '-4px',
            borderRadius: '50%', border: '2px solid #ffffff',
            transform: 'translate(0px, 4px) rotate(-6deg) skewX(0deg) scale(1.28, 0.74)',
            offset: 0.50, easing: 'ease-in-out'
          },
          {
            width: '16px', height: '13px', marginLeft: '-8px', marginTop: '-2px',
            borderRadius: '50%', border: '2px solid #ffffff',
            transform: 'translate(0px, 7px) rotate(-10deg) skewX(0deg) scale(1.44, 0.62)',
            offset: 0.69, easing: 'cubic-bezier(0.14, 1, 0.28, 1)'
          },
          arrivePinFrame
        ], { duration: 820, fill: 'forwards' }));

        spawnChargeBurst(cx, cy + 4, 390, token);
        schedule(() => triggerImmediateTouchdown(cx, cy, token, onReadyForMap, -12), 820, token);
        return;
      }

      // V2 · Asymmetric Shear -> Charged Diamond Hold -> Immediate Pin Squash & Pop
      if (id === 'V2') {
        track(morphActor.animate([
          startFrame,
          {
            width: '176px', height: '62px', marginLeft: '-88px', marginTop: '-31px',
            borderRadius: '18px', border: '1.5px solid rgba(255,255,255,0.22)',
            transform: 'translate(8px, 0px) rotate(4deg) skewX(-10deg) scale(1.02, 1.02)',
            offset: 0.18, easing: 'cubic-bezier(0.82, 0, 0.18, 1)'
          },
          {
            width: '16px', height: '42px', marginLeft: '-8px', marginTop: '-26px',
            borderRadius: '6px', border: '1.8px solid #ffffff',
            transform: 'translate(-6px, -6px) rotate(24deg) skewX(14deg) scale(0.95, 1.15)',
            offset: 0.34, easing: 'cubic-bezier(0.22, 1.35, 0.36, 1)'
          },
          {
            width: '34px', height: '34px', marginLeft: '-17px', marginTop: '-39px',
            borderRadius: '7px', border: '2px solid #ffffff',
            transform: 'translate(0px, -2px) rotate(45deg) skewX(0deg) scale(1.06, 0.96)',
            offset: 0.54, easing: 'ease-in-out'
          },
          {
            width: '30px', height: '30px', marginLeft: '-15px', marginTop: '-35px',
            borderRadius: '6px', border: '2px solid #ffffff',
            transform: 'translate(0px, 1px) rotate(45deg) skewX(0deg) scale(0.88, 0.88)',
            offset: 0.72, easing: 'cubic-bezier(0.16, 1, 0.28, 1)'
          },
          arrivePinFrame
        ], { duration: 880, fill: 'forwards' }));

        spawnChargeBurst(cx, cy - 20, 480, token);
        schedule(() => triggerImmediateTouchdown(cx, cy, token, onReadyForMap, -12), 880, token);
        return;
      }

      // V4 · Off-Axis Slingshot -> Asymmetric Twin Comet Orbit -> Immediate Fusion Squash!
      if (id === 'V4') {
        track(morphActor.animate([
          startFrame,
          {
            width: '176px', height: '62px', marginLeft: '-88px', marginTop: '-31px',
            borderRadius: '20px', border: '1.5px solid rgba(255,255,255,0.22)',
            transform: 'translate(-14px, 0px) rotate(-3.5deg) skewX(8deg) scale(1.04, 1.03)',
            offset: 0.44, easing: 'cubic-bezier(0.84, 0, 0.16, 1)'
          },
          {
            width: '14px', height: '24px', marginLeft: '-7px', marginTop: '-12px',
            borderRadius: '50%', border: '1.5px solid rgba(255,255,255,0.2)',
            transform: 'translate(10px, -6px) rotate(18deg) skewX(-10deg) scale(0.9, 1.1)',
            opacity: 1, offset: 0.84
          },
          {
            width: '12px', height: '12px', marginLeft: '-6px', marginTop: '-26px',
            borderRadius: '50%', border: '1.5px solid transparent',
            transform: 'translate(0px, 0px) rotate(0deg) skewX(0deg) scale(0.7, 0.7)',
            opacity: 0
          }
        ], { duration: 380, fill: 'forwards' }));

        schedule(() => {
          const orbitWrap = document.createElement('div');
          orbitWrap.style.cssText = `position:absolute; left:${cx}px; top:${cy - 22}px; width:0; height:0;`;
          fxLayer.appendChild(orbitWrap);

          [
            { side: -1, size: 15, bg: '#0f172a', rx: 32, ry: 14 },
            { side:  1, size: 9,  bg: '#3b82f6', rx: 25, ry: 10 }
          ].forEach((cfg) => {
            const dot = document.createElement('div');
            dot.style.cssText = `
              position:absolute; left:${-cfg.size/2}px; top:${-cfg.size/2}px;
              width:${cfg.size}px; height:${cfg.size}px; border-radius:999px;
              background:${cfg.bg}; box-shadow: 0 6px 14px rgba(15,23,42,0.28);
            `;
            orbitWrap.appendChild(dot);
            track(dot.animate([
              { transform: 'translate(0px, 14px) scale(0.8)', opacity: 1 },
              { transform: `translate(${cfg.side * cfg.rx}px, ${-cfg.ry}px) scale(1.22, 0.85)`, opacity: 1, offset: 0.42, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
              { transform: `translate(${cfg.side * cfg.rx * 0.85}px, ${cfg.ry * 0.5}px) scale(1.0)`, opacity: 1, offset: 0.68, easing: 'cubic-bezier(0.75, 0, 0.9, 0.2)' },
              { transform: 'translate(0px, 0px) scale(0.5)', opacity: 0 }
            ], { duration: 440, fill: 'forwards' }));
          });

          track(orbitWrap.animate([
            { transform: 'rotate(-16deg)' },
            { transform: 'rotate(256deg)' }
          ], { duration: 440, easing: 'cubic-bezier(0.55, 0.04, 0.45, 0.96)', fill: 'forwards' }));
        }, 330, token);

        spawnChargeBurst(cx, cy - 22, 570, token);

        schedule(() => {
          track(morphActor.animate([
            {
              width: '18px', height: '18px', marginLeft: '-9px', marginTop: '-34px',
              borderRadius: '50%', border: '2px solid #ffffff',
              transform: 'translate(0px, 0px) rotate(-18deg) skewX(0deg) scale(1.32, 0.72)', opacity: 1
            },
            { ...arrivePinFrame, opacity: 1 }
          ], { duration: 220, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'forwards' }));
        }, 760, token);

        schedule(() => triggerImmediateTouchdown(cx, cy, token, onReadyForMap, -12), 980, token);
        return;
      }

      // V5 · Side-Pull Tension -> Charged Anchored Pad -> Stem Whip -> Immediate Squash!
      if (id === 'V5') {
        track(morphActor.animate([
          startFrame,
          {
            width: '176px', height: '62px', marginLeft: '-88px', marginTop: '-31px',
            borderRadius: '18px', border: '1.5px solid rgba(255,255,255,0.22)',
            transform: 'translate(14px, 0px) rotate(2.5deg) skewX(-6deg) scale(1.02, 1.02)',
            offset: 0.18, easing: 'cubic-bezier(0.84, 0, 0.16, 1)'
          },
          {
            width: '22px', height: '12px', marginLeft: '-11px', marginTop: '-6px',
            borderRadius: '50%', border: '1.5px solid rgba(255,255,255,0.2)',
            transform: 'translate(-2px, 3px) rotate(-4deg) skewX(6deg) scale(1.25, 0.74)',
            offset: 0.35, easing: 'ease-in-out'
          },
          {
            width: '20px', height: '10px', marginLeft: '-10px', marginTop: '-3px',
            borderRadius: '50%', border: '2px solid #ffffff',
            transform: 'translate(0px, 6px) rotate(0deg) skewX(0deg) scale(1.42, 0.60)',
            offset: 0.54, easing: 'cubic-bezier(0.14, 1, 0.25, 1)'
          },
          {
            width: '12px', height: '66px', marginLeft: '-6px', marginTop: '-66px',
            borderRadius: '999px', border: '2px solid #ffffff',
            transform: 'translate(0px, -6px) rotate(3deg) skewX(0deg) scale(0.90, 1.12)',
            offset: 0.74, easing: 'cubic-bezier(0.22, 1.25, 0.36, 1)'
          },
          arrivePinFrame
        ], { duration: 880, fill: 'forwards' }));

        spawnChargeBurst(cx, cy + 4, 330, token);
        schedule(() => triggerImmediateTouchdown(cx, cy, token, onReadyForMap, -12), 880, token);
        return;
      }

      // V8 · Magnetic Tri-Shard Burst -> Hang-Time -> Immediate Re-Forge Squash!
      track(morphActor.animate([
        startFrame,
        {
          width: '178px', height: '64px', marginLeft: '-89px', marginTop: '-32px',
          borderRadius: '18px', border: '1.5px solid rgba(255,255,255,0.24)',
          transform: 'translate(0px, -2px) rotate(2deg) skewX(-5deg) scale(1.04, 1.04)',
          opacity: 1, offset: 0.55, easing: 'cubic-bezier(0.84, 0, 0.16, 1)'
        },
        {
          width: '28px', height: '18px', marginLeft: '-14px', marginTop: '-9px',
          borderRadius: '8px', border: '1.5px solid transparent',
          transform: 'translate(0px, 0px) rotate(-12deg) skewX(10deg) scale(0.7, 0.7)',
          opacity: 0
        }
      ], { duration: 320, fill: 'forwards' }));

      schedule(() => {
        const shards = [
          { w: 18, h: 18, r: '6px',   bg: '#0f172a', tx: -36, ty: -26, rot: -28, delay: 0 },
          { w: 24, h: 11, r: '999px', bg: '#1e293b', tx:  38, ty: -14, rot:  34, delay: 25 },
          { w: 11, h: 11, r: '999px', bg: '#3b82f6', tx:  -8, ty:  28, rot:  0,  delay: 48 }
        ];
        shards.forEach(s => {
          const el = document.createElement('div');
          el.style.cssText = `
            position:absolute; left:${cx - s.w/2}px; top:${cy - 18 - s.h/2}px;
            width:${s.w}px; height:${s.h}px; border-radius:${s.r};
            background:${s.bg}; box-shadow: 0 8px 18px -6px rgba(15,23,42,0.36);
          `;
          fxLayer.appendChild(el);
          track(el.animate([
            { transform: 'translate(0px, 14px) rotate(0deg) scale(0.6)', opacity: 1 },
            { transform: `translate(${s.tx}px, ${s.ty}px) rotate(${s.rot}deg) scale(1.12)`, opacity: 1, offset: 0.32, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
            { transform: `translate(${s.tx * 1.12}px, ${s.ty * 1.12}px) rotate(${s.rot * 1.15}deg) scale(1.04)`, opacity: 1, offset: 0.66, easing: 'cubic-bezier(0.88, 0, 0.92, 0.18)' },
            { transform: 'translate(0px, -10px) rotate(0deg) scale(0.45)', opacity: 0 }
          ], { duration: 500, delay: s.delay, fill: 'forwards' }));
        });
      }, 280, token);

      spawnChargeBurst(cx, cy - 22, 570, token);

      schedule(() => {
        track(morphActor.animate([
          {
            width: '22px', height: '22px', marginLeft: '-11px', marginTop: '-42px',
            borderRadius: '50% 50% 50% 10%', border: '2px solid #ffffff',
            transform: 'translate(0px, 4px) rotate(-32deg) skewX(0deg) scale(1.34, 0.72)', opacity: 1
          },
          { ...arrivePinFrame, opacity: 1 }
        ], { duration: 220, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'forwards' }));
      }, 770, token);

      schedule(() => triggerImmediateTouchdown(cx, cy, token, onReadyForMap, -12), 990, token);
    }

    // M2 · ARCHITECTURAL GRID TILES MAP REVEAL (Theme-Aware Curtain!)
    function runArchitecturalGridTiles(cx, cy, token, onDone) {
      if (token !== morphToken || !isSearching) return;
      const W = stage.clientWidth;
      const H = stage.clientHeight;

      mapLayer.classList.add('is-live');
      if (leafletMap) leafletMap.invalidateSize({ animate: false });
      mapCurtain.classList.add('is-live');
      mapCurtain.setAttribute('viewBox', `0 0 ${W} ${H}`);

      mapLayer.style.transformOrigin = `${cx}px ${cy}px`;
      track(mapLayer.animate([
        { transform: 'scale(1.07)' },
        { transform: 'scale(1.0)' }
      ], { duration: 1150, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }));

      const cols = 8, rows = 6;
      const tw = W / cols, th = H / rows;
      const tiles = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const tx = (c + 0.5) * tw;
          const ty = (r + 0.5) * th;
          const dx = tx - cx, dy = ty - cy;
          const dist = Math.hypot(dx, dy);
          const asymBias = (dx * -0.26 + dy * 0.22);
          const score = Math.max(0, dist + asymBias + rand(-26, 26));
          tiles.push({ x: c * tw, y: r * th, score });
        }
      }
      const maxScore = Math.max(...tiles.map(t => t.score)) || 1;
      const curtainBg = currentTheme === 'dark' ? '#101217' : '#f9fbff';
      const tileStroke = currentTheme === 'dark' ? 'rgba(148,163,184,0.22)' : 'rgba(15,23,42,0.14)';

      const maskRects = tiles.map((t, i) =>
        `<rect id="mt_${i}" x="${(t.x - 0.5).toFixed(1)}" y="${(t.y - 0.5).toFixed(1)}" width="${(tw + 1).toFixed(1)}" height="${(th + 1).toFixed(1)}" fill="black" style="transform-box:fill-box; transform-origin:center; transform:scale(0);"/>`
      ).join('');
      const borderRects = tiles.map((t, i) =>
        `<rect id="bt_${i}" x="${t.x.toFixed(1)}" y="${t.y.toFixed(1)}" width="${tw.toFixed(1)}" height="${th.toFixed(1)}" fill="none" stroke="${tileStroke}" stroke-width="1" opacity="0" style="transform-box:fill-box; transform-origin:center; transform:scale(0.45);"/>`
      ).join('');

      mapCurtain.innerHTML = `
        <defs>
          <mask id="gridMask">
            <rect width="${W}" height="${H}" fill="white"/>
            ${maskRects}
          </mask>
        </defs>
        <rect width="${W}" height="${H}" fill="${curtainBg}" mask="url(#gridMask)"/>
        <g>${borderRects}</g>`;

      tiles.forEach((t, i) => {
        const delay = (t.score / maxScore) * 600;
        const mEl = document.getElementById(`mt_${i}`);
        const bEl = document.getElementById(`bt_${i}`);
        track(mEl.animate([
          { transform: 'scale(0)' },
          { transform: 'scale(1.03)' }
        ], { duration: 430, delay, easing: 'cubic-bezier(0.22, 1.15, 0.36, 1)', fill: 'forwards' }));

        track(bEl.animate([
          { transform: 'scale(0.5)', opacity: 0.72 },
          { transform: 'scale(1)',   opacity: 0 }
        ], { duration: 410, delay, easing: 'ease-out', fill: 'forwards' }));
      });

      schedule(onDone, 1080, token);
    }

    function finishMapReveal(token) {
      if (token !== morphToken || !isSearching || !leafletMap) return;
      mapCurtain.classList.remove('is-live');
      mapCurtain.innerHTML = '';
      mapLayer.style.transform = 'none';
      fxLayer.innerHTML = '';
      stage.classList.add('stage-map');

      const staticPinHtml = `
        <div class="hs-pin">
          <div class="hs-pin-shadow"></div>
          <div class="hs-pin-head"></div>
          <div class="hs-pin-icon">
            <svg class="w-[19px] h-[19px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5"/><path d="M5.5 9.5V20h13V9.5"/></svg>
          </div>
        </div>`;
      const icon = L.divIcon({
        className: 'hs-leaflet-pin',
        html: staticPinHtml,
        iconSize: [46, 58],
        iconAnchor: [23, 55]
      });
      bestMarker = L.marker([BEST_HOME.lat, BEST_HOME.lng], { icon, zIndexOffset: 1000 }).addTo(leafletMap);
      pinOverlay.classList.remove('is-live');
      morphActor.classList.remove('is-live');

      leafletMap.setMaxBounds(L.latLngBounds(MAP_BOUNDS).pad(0.02));
      leafletMap.options.maxBoundsViscosity = 0.85;

      mapUi.classList.add('is-live');

      OTHER_HOMES.forEach((h, i) => {
        const pIcon = L.divIcon({
          className: 'hs-price-icon',
          html: `<div class="price-pill">${h.price}</div>`,
          iconSize: [0, 0]
        });
        const m = L.marker([h.lat, h.lng], { icon: pIcon }).addTo(leafletMap);
        priceMarkers.push(m);
        schedule(() => {
          const el = m.getElement && m.getElement();
          const pill = el && el.querySelector('.price-pill');
          if (pill) {
            pill.classList.add('is-in');
            pill.animate([
              { transform: 'translate(-50%, -50%) scale(0, 0)' },
              { transform: 'translate(-50%, -50%) scale(1.24, 0.80)', offset: 0.48, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
              { transform: 'translate(-50%, -50%) scale(0.92, 1.12)', offset: 0.76, easing: 'ease-out' },
              { transform: 'translate(-50%, -50%) scale(1, 1)' }
            ], { duration: 440 });
          }
        }, 160 + i * 95, token);
      });
    }

    function teardownMapSequence() {
      morphToken++;
      seqTimers.forEach(id => clearTimeout(id));
      seqTimers = [];
      runningAnims.forEach(a => { try { a.cancel(); } catch (e) {} });
      runningAnims = [];
      stage.classList.remove('stage-morphing', 'stage-map');
      morphActor.classList.remove('is-live');
      morphActor.style.cssText = '';
      rouletteReel.style.transform = 'translateY(-130px)';
      rouletteReel.style.filter = 'none';
      pinOverlay.classList.remove('is-live');
      pinOverlay.style.cssText = '';
      fxLayer.innerHTML = '';
      mapCurtain.classList.remove('is-live');
      mapCurtain.innerHTML = '';
      mapUi.classList.remove('is-live');
      mapLayer.classList.remove('is-live');
      mapLayer.style.transform = '';
      if (leafletMap) {
        if (bestMarker) { leafletMap.removeLayer(bestMarker); bestMarker = null; }
        priceMarkers.forEach(m => leafletMap.removeLayer(m));
        priceMarkers = [];
      }
    }

    _stub('btnMapBack').addEventListener('click', (e) => {
      e.stopPropagation();
      resetFromFinding(true);
    });

    // Boot
    updateThemeButtons();
    createOrganicStreams();
    replayEntrance();
    _raf(tick);

  return () => {
    _dead = true;
    _timers.forEach(clearTimeout); _intervals.forEach(clearInterval); _offs.forEach(f => f());
    try { leafletMap && leafletMap.remove(); } catch (e) {}
  };
}
