/* =========================================================
   PREVIEW.STUDIO — script.js
   ========================================================= */
(() => {
  'use strict';

  const W = 1920;
  const H = 1080;
  const MAX_SIDE = 2200;
  const SNAP_THRESHOLD = 8;

  fabric.filterBackend = new fabric.Canvas2dFilterBackend();
  fabric.Object.prototype.objectCaching = false;

  /* ─────────── ФИЛЬТР ТОНИРОВАНИЯ ─────────── */
  const TintFilter = fabric.util.createClass(fabric.Image.filters.BaseFilter, {
    type: 'Tint',
    initialize(options) {
      options = options || {};
      this.color = options.color || '#ff0000';
      this.alpha = options.alpha !== undefined ? options.alpha : 0;
    },
    applyTo2d(options) {
      const data = options.imageData.data;
      const c = new fabric.Color(this.color).getSource();
      const a = this.alpha;
      const ia = 1 - a;
      for (let i = 0; i < data.length; i += 4) {
        data[i]     = data[i]     * ia + c[0] * a;
        data[i + 1] = data[i + 1] * ia + c[1] * a;
        data[i + 2] = data[i + 2] * ia + c[2] * a;
      }
    }
  });
  fabric.Image.filters.Tint = TintFilter;

  /* ─────────── СОСТОЯНИЕ ─────────── */
  const state = {
    files: [],
    tree: null,
    objectUrls: [],
    dragFile: null,
    suppressSync: false,
    guides: { v: null, h: null },
    bgDataUrl: null
  };

  /* ─────────── CANVAS ─────────── */
  const canvas = new fabric.Canvas('c', {
    width: W,
    height: H,
    backgroundColor: '#1a1a1f',
    preserveObjectStacking: true,
    selection: true,
    uniformScaling: false,
    enableRetinaScaling: false
  });

  const area = document.getElementById('canvasArea');
  const wrapper = document.getElementById('canvasWrapper');

  function fitCanvas() {
    const pad = 56;
    const availW = area.clientWidth - pad;
    const availH = area.clientHeight - pad;
    if (availW <= 0 || availH <= 0) return;

    let w = availW;
    let h = w * 9 / 16;
    if (h > availH) { h = availH; w = h * 16 / 9; }
    w = Math.max(200, Math.floor(w));
    h = Math.max(112, Math.floor(h));

    wrapper.style.width = w + 'px';
    wrapper.style.height = h + 'px';

    canvas.setDimensions({ width: w, height: h });
    canvas.setZoom(w / W);
    canvas.renderAll();
  }

  window.addEventListener('resize', fitCanvas);
  if (window.ResizeObserver) new ResizeObserver(fitCanvas).observe(area);
  setTimeout(fitCanvas, 30);

  /* ─────────── DOM ─────────── */
  const $ = id => document.getElementById(id);

  const folderInput = $('folderInput');
  const filesInput  = $('filesInput');
  const fileTreeEl  = $('fileTree');
  const fileCountEl = $('fileCount');
  const searchInput = $('searchInput');

  const posXEl = $('posX'), posYEl = $('posY');
  const sizeWEl = $('sizeW'), sizeHEl = $('sizeH');
  const rotRange = $('rotRange'), rotVal = $('rotVal');
  const opRange = $('opRange'), opVal = $('opVal');

  const brRange = $('brRange'), brVal = $('brVal');
  const coRange = $('coRange'), coVal = $('coVal');
  const saRange = $('saRange'), saVal = $('saVal');
  const huRange = $('huRange'), huVal = $('huVal');
  const tintColorEl = $('tintColor');
  const tiRange = $('tiRange'), tiVal = $('tiVal');

  const glowEnabled = $('glowEnabled');
  const glowColorEl = $('glowColor');
  const glowBlurEl = $('glowBlur');
  const glowAlphaEl = $('glowAlpha');
  const glowBlurVal = $('glowBlurVal');
  const glowAlphaVal = $('glowAlphaVal');

  const shadowEnabled = $('shadowEnabled');
  const shadowColorEl = $('shadowColor');
  const shadowBlurEl = $('shadowBlur');
  const shadowXEl = $('shadowX');
  const shadowYEl = $('shadowY');
  const shadowAlphaEl = $('shadowAlpha');
  const shadowBlurVal = $('shadowBlurVal');
  const shadowXVal = $('shadowXVal');
  const shadowYVal = $('shadowYVal');
  const shadowAlphaVal = $('shadowAlphaVal');

  const noSelectionEl = $('noSelection');
  const propsPanelEl  = $('propsPanel');
  const noSelectionFx = $('noSelectionFx');
  const fxPanel       = $('fxPanel');
  const textSection   = $('textSection');

  const fontFamilyEl = $('fontFamily');
  const fontSizeEl   = $('fontSize');
  const textColorEl  = $('textColor');
  const boldBtn      = $('boldBtn');
  const italicBtn    = $('italicBtn');
  const underlineBtn = $('underlineBtn');

  const bgColorEl       = $('bgColor');
  const bgTransparentEl = $('bgTransparent');
  const layersListEl    = $('layersList');

  const guideV = $('guideV');
  const guideH = $('guideH');

  /* ═══════════════════════════════════════════════════════
     ТЕМА
     ═══════════════════════════════════════════════════════ */
  const DEFAULT_ACCENT = '#e63946';

  function hexToRgb(hex) {
    const h = hex.replace('#','');
    return [
      parseInt(h.substring(0,2),16),
      parseInt(h.substring(2,4),16),
      parseInt(h.substring(4,6),16)
    ];
  }

  function shiftColor(hex, amount) {
    const [r,g,b] = hexToRgb(hex);
    const f = amount / 100;
    const target = f > 0 ? 255 : 0;
    const p = Math.abs(f);
    const nr = Math.round(r + (target - r) * p);
    const ng = Math.round(g + (target - g) * p);
    const nb = Math.round(b + (target - b) * p);
    return '#' + [nr,ng,nb].map(v => v.toString(16).padStart(2,'0')).join('');
  }

  function setAccentColor(hex, save = true) {
    const [r,g,b] = hexToRgb(hex);
    const root = document.documentElement;
    root.style.setProperty('--accent', hex);
    root.style.setProperty('--accent-2', shiftColor(hex, 15));
    root.style.setProperty('--accent-dark', shiftColor(hex, -30));
    root.style.setProperty('--accent-soft', `rgba(${r},${g},${b},.14)`);
    root.style.setProperty('--accent-glow', `rgba(${r},${g},${b},.45)`);
    root.style.setProperty('--accent-glow-2', `rgba(${r},${g},${b},.2)`);

    canvas.getObjects().forEach(o => {
      if (o._isGlowClone) return;
      o.set({ cornerColor: hex, borderColor: hex });
    });
    canvas.renderAll();

    if (save) try { localStorage.setItem('preview.accent', hex); } catch (_) {}
    document.querySelectorAll('#accentPresets button').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.color.toLowerCase() === hex.toLowerCase());
    });
  }

  let savedAccent = DEFAULT_ACCENT;
  try {
    const s = localStorage.getItem('preview.accent');
    if (s && /^#[0-9a-fA-F]{6}$/.test(s)) savedAccent = s;
  } catch (_) {}
  setAccentColor(savedAccent, false);

  $('accentPicker').value = savedAccent;
  $('accentPicker').addEventListener('input', e => setAccentColor(e.target.value));
  document.querySelectorAll('#accentPresets button').forEach(btn => {
    btn.addEventListener('click', () => {
      const c = btn.dataset.color;
      $('accentPicker').value = c;
      setAccentColor(c);
    });
  });
  $('resetThemeBtn').addEventListener('click', () => {
    $('accentPicker').value = DEFAULT_ACCENT;
    setAccentColor(DEFAULT_ACCENT);
  });

  $('settingsBtn').addEventListener('click', () => $('settingsModal').classList.add('open'));
  document.querySelectorAll('[data-close-modal]').forEach(el => {
    el.addEventListener('click', () => $('settingsModal').classList.remove('open'));
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') $('settingsModal').classList.remove('open');
  });

  /* ═══════════════════════════════════════════════════════
     ФАЙЛЫ
     ═══════════════════════════════════════════════════════ */
  folderInput.addEventListener('change', e => handleFiles([...e.target.files]));
  filesInput.addEventListener('change',  e => handleFiles([...e.target.files]));

  function handleFiles(files) {
    state.objectUrls.forEach(u => URL.revokeObjectURL(u));
    state.objectUrls = [];

    const imgs = files.filter(f => /\.(png|jpe?g|webp|gif|bmp)$/i.test(f.name));
    state.files = imgs;
    fileCountEl.textContent = imgs.length;
    state.tree = buildTree(imgs);
    renderTree();
  }

  function buildTree(files) {
    const root = { files: [], dirs: {} };
    for (const f of files) {
      const path = f.webkitRelativePath || f.name;
      const parts = path.split('/');
      let node = root;
      for (let i = 0; i < parts.length - 1; i++) {
        const d = parts[i];
        if (!node.dirs[d]) node.dirs[d] = { files: [], dirs: {} };
        node = node.dirs[d];
      }
      node.files.push({ name: parts[parts.length - 1], file: f });
    }
    return root;
  }

  function renderTree() {
    fileTreeEl.innerHTML = '';
    if (!state.files.length) {
      fileTreeEl.innerHTML = `
        <div class="empty-hint">
          <div class="empty-icon">📂</div>
          <p>Загрузите папку с PNG-файлами</p>
          <p class="dim">Клик — добавить на холст<br>Перетаскивание — в нужное место</p>
        </div>`;
      return;
    }
    renderNode(state.tree, fileTreeEl);
  }

  function renderNode(node, container) {
    for (const [name, sub] of Object.entries(node.dirs)) {
      const details = document.createElement('details');
      const summary = document.createElement('summary');
      summary.textContent = '📁 ' + name;
      details.appendChild(summary);

      const inner = document.createElement('div');
      inner.className = 'tree-children';
      renderNode(sub, inner);
      details.appendChild(inner);
      container.appendChild(details);
    }

    for (const item of node.files) {
      const el = document.createElement('div');
      el.className = 'file-item';
      el.draggable = true;
      el.dataset.name = item.name.toLowerCase();
      el.title = item.file.webkitRelativePath || item.name;

      const url = URL.createObjectURL(item.file);
      state.objectUrls.push(url);

      const img = document.createElement('img');
      img.src = url;
      img.loading = 'lazy';
      el.appendChild(img);

      const span = document.createElement('span');
      span.textContent = item.name;
      el.appendChild(span);

      el.addEventListener('click', () => addImageFromFile(item.file));
      el.addEventListener('dragstart', ev => {
        state.dragFile = item.file;
        try { ev.dataTransfer.setData('text/plain', item.name); } catch (_) {}
        ev.dataTransfer.effectAllowed = 'copy';
      });
      el.addEventListener('dragend', () => { state.dragFile = null; });

      container.appendChild(el);
    }
  }

  searchInput.addEventListener('input', () => {
    const q = searchInput.value.trim().toLowerCase();
    document.querySelectorAll('#fileTree .file-item').forEach(el => {
      el.style.display = (!q || el.dataset.name.includes(q)) ? '' : 'none';
    });
  });

  /* ═══════════════════════════════════════════════════════
     ЭФФЕКТЫ ПО УМОЛЧАНИЮ
     ═══════════════════════════════════════════════════════ */
  function defaultFx() {
    return {
      brightness: 0, contrast: 0, saturation: 0, hue: 0,
      tintColor: '#e63946', tintAlpha: 0,
      glow:   { enabled: false, color: '#e63946', blur: 30, alpha: 80 },
      shadow: { enabled: false, color: '#000000', blur: 15, alpha: 60, offsetX: 12, offsetY: 12 }
    };
  }

  /* ═══════════════════════════════════════════════════════
     ФИЛЬТРЫ
     ═══════════════════════════════════════════════════════ */
  function buildFilterList(fx) {
    const filters = [];
    if (fx.brightness !== 0) filters.push(new fabric.Image.filters.Brightness({ brightness: fx.brightness / 100 }));
    if (fx.contrast   !== 0) filters.push(new fabric.Image.filters.Contrast({ contrast: fx.contrast / 100 }));
    if (fx.saturation !== 0) filters.push(new fabric.Image.filters.Saturation({ saturation: fx.saturation / 100 }));
    if (fx.hue        !== 0) filters.push(new fabric.Image.filters.HueRotation({ rotation: fx.hue * Math.PI / 180 }));
    if (fx.tintAlpha  > 0)   filters.push(new TintFilter({ color: fx.tintColor, alpha: fx.tintAlpha / 100 }));
    return filters;
  }

  function applyFilters(obj) {
    if (!obj || !obj._fx || obj._isGlowClone) return;
    obj.filters = buildFilterList(obj._fx);
    obj.applyFilters();
    if (obj._glowClone) {
      obj._glowClone.filters = buildFilterList(obj._fx);
      obj._glowClone.applyFilters();
    }
    canvas.renderAll();
  }

  /* ═══════════════════════════════════════════════════════
     ТЕНЬ
     ═══════════════════════════════════════════════════════ */
  function applyShadowToObject(obj) {
    if (!obj || !obj._fx || obj._isGlowClone) return;
    const s = obj._fx.shadow;
    if (!s.enabled || s.alpha <= 0) {
      obj.set('shadow', null);
    } else {
      const [r,g,b] = hexToRgb(s.color);
      obj.set('shadow', new fabric.Shadow({
        color: `rgba(${r},${g},${b},${s.alpha / 100})`,
        blur: s.blur,
        offsetX: s.offsetX,
        offsetY: s.offsetY
      }));
    }
  }

  /* ═══════════════════════════════════════════════════════
     СВЕТ — клон-подложка
     ═══════════════════════════════════════════════════════ */
  function removeGlowClone(obj) {
    if (!obj) return;
    if (obj._glowClone) {
      const c = obj._glowClone;
      obj._glowClone = null;
      const arr = canvas.getObjects();
      if (arr.includes(c)) canvas.remove(c);
    }
  }

  function makeGlowShadow(g) {
    const [r, gg, b] = hexToRgb(g.color);
    return new fabric.Shadow({
      color: `rgba(${r},${gg},${b},${g.alpha / 100})`,
      blur: g.blur,
      offsetX: 0,
      offsetY: 0
    });
  }

  function updateGlowClone(obj) {
    if (!obj || obj._isGlowClone) return;

    const g = obj._fx && obj._fx.glow;
    const shouldShow = g && g.enabled && g.alpha > 0 && g.blur > 0;

    if (!shouldShow) {
      removeGlowClone(obj);
      rebuildLayerOrder();
      return;
    }

    if (obj._glowClone && canvas.getObjects().includes(obj._glowClone)) {
      const c = obj._glowClone;
      c.set('shadow', makeGlowShadow(g));
      c.set('opacity', obj.opacity !== undefined ? obj.opacity : 1);
      c.filters = buildFilterList(obj._fx);
      if (typeof c.applyFilters === 'function') c.applyFilters();
      syncGlowClone(obj);
      canvas.renderAll();
      return;
    }

    removeGlowClone(obj);
    obj.clone(cloned => {
      if (!canvas.getObjects().includes(obj)) return;

      cloned.set({
        originX: obj.originX,
        originY: obj.originY,
        left: obj.left,
        top: obj.top,
        angle: obj.angle,
        scaleX: obj.scaleX,
        scaleY: obj.scaleY,
        flipX: obj.flipX,
        flipY: obj.flipY,
        skewX: obj.skewX,
        skewY: obj.skewY,
        opacity: obj.opacity !== undefined ? obj.opacity : 1,
        shadow: makeGlowShadow(g),
        selectable: false,
        evented: false,
        hasControls: false,
        hasBorders: false,
        hoverCursor: 'default',
        perPixelTargetFind: false,
        objectCaching: false
      });

      cloned.filters = buildFilterList(obj._fx);
      if (typeof cloned.applyFilters === 'function') cloned.applyFilters();

      cloned._fx = null;
      cloned._isGlowClone = true;
      cloned._glowClone = null;

      canvas.add(cloned);
      obj._glowClone = cloned;
      rebuildLayerOrder();
    });
  }

  function syncGlowClone(obj) {
    if (!obj || !obj._glowClone) return;
    const c = obj._glowClone;
    c.set({
      left: obj.left,
      top: obj.top,
      angle: obj.angle,
      scaleX: obj.scaleX,
      scaleY: obj.scaleY,
      flipX: obj.flipX,
      flipY: obj.flipY,
      skewX: obj.skewX,
      skewY: obj.skewY,
      originX: obj.originX,
      originY: obj.originY,
      opacity: obj.opacity !== undefined ? obj.opacity : 1
    });
    c.setCoords();
  }

  /* ═══════════════════════════════════════════════════════
     ПОРЯДОК СЛОЁВ
     Пересобирает canvas._objects так, чтобы каждый клон
     свечения стоял РОВНО ПОД своим родителем, а порядок
     оригиналов сохранялся неизменным.
     ═══════════════════════════════════════════════════════ */
  function rebuildLayerOrder() {
    const currentAll = canvas.getObjects().slice();
    const originals = currentAll.filter(o => !o._isGlowClone);

    const newOrder = [];
    originals.forEach(o => {
      if (o._glowClone && currentAll.includes(o._glowClone)) {
        newOrder.push(o._glowClone);
      }
      newOrder.push(o);
    });

    canvas._objects.length = 0;
    for (const obj of newOrder) {
      canvas._objects.push(obj);
    }
    canvas.renderAll();
  }

  // Алиас для старых вызовов
  function repositionGlowClones() {
    rebuildLayerOrder();
  }

  /* ═══════════════════════════════════════════════════════
     ЛОГИЧЕСКОЕ ПЕРЕМЕЩЕНИЕ СЛОЯ (up/down)
     ═══════════════════════════════════════════════════════ */
  function moveLayer(obj, direction) {
    if (!obj || obj._isGlowClone) return;
    const all = canvas.getObjects();
    const originals = all.filter(o => !o._isGlowClone);
    const idx = originals.indexOf(obj);
    if (idx === -1) return;

    const targetIdx = direction === 'up' ? idx + 1 : idx - 1;
    if (targetIdx < 0 || targetIdx >= originals.length) return;

    [originals[idx], originals[targetIdx]] = [originals[targetIdx], originals[idx]];

    const newOrder = [];
    originals.forEach(o => {
      if (o._glowClone) newOrder.push(o._glowClone);
      newOrder.push(o);
    });
    canvas._objects.length = 0;
    for (const o of newOrder) canvas._objects.push(o);

    canvas.renderAll();
    updateLayers();
  }

  /* ═══════════════════════════════════════════════════════
     ДОБАВЛЕНИЕ ИЗОБРАЖЕНИЯ
     ═══════════════════════════════════════════════════════ */
  function addImageFromFile(file, dropX, dropY) {
    const url = URL.createObjectURL(file);
    const rawImg = new Image();

    rawImg.onload = () => {
      URL.revokeObjectURL(url);

      let iw = rawImg.naturalWidth, ih = rawImg.naturalHeight;
      if (iw > MAX_SIDE || ih > MAX_SIDE) {
        const s = Math.min(MAX_SIDE / iw, MAX_SIDE / ih);
        iw = Math.round(iw * s);
        ih = Math.round(ih * s);
      }

      const off = document.createElement('canvas');
      off.width = iw;
      off.height = ih;
      off.getContext('2d').drawImage(rawImg, 0, 0, iw, ih);

      const mime = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png';
      const dataUrl = off.toDataURL(mime, 0.92);

      createFabricImage(dataUrl, file.name, dropX, dropY);
    };

    rawImg.onerror = () => {
      URL.revokeObjectURL(url);
      alert('Не удалось загрузить: ' + file.name);
    };

    rawImg.src = url;
  }

  function createFabricImage(dataUrl, name, dropX, dropY) {
    fabric.Image.fromURL(dataUrl, fImg => {
      const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#e63946';

      fImg.set({
        originX: 'center', originY: 'center',
        cornerColor: accent, cornerStrokeColor: '#ffffff', borderColor: accent,
        cornerSize: 12, cornerStyle: 'circle', transparentCorners: false, padding: 3,
        objectCaching: false
      });

      const maxW = W * 0.7, maxH = H * 0.7;
      let s = 1;
      if (fImg.width > maxW) s = maxW / fImg.width;
      if (fImg.height * s > maxH) s = maxH / fImg.height;
      fImg.scale(s);

      fImg.set({
        left: (dropX !== undefined) ? dropX : W / 2,
        top:  (dropY !== undefined) ? dropY : H / 2
      });

      fImg._fx = defaultFx();
      fImg._name = name;
      fImg._thumbUrl = makeThumb(fImg);
      fImg._locked = false;

      canvas.add(fImg);
      canvas.setActiveObject(fImg);
      canvas.renderAll();
      updateLayers();
    });
  }

  function makeThumb(fImg) {
    try {
      const el = fImg._element || fImg._originalElement;
      if (!el) return '';
      const size = 64;
      const iw = el.naturalWidth || el.width;
      const ih = el.naturalHeight || el.height;
      const ratio = Math.min(size / iw, size / ih, 1);
      const c = document.createElement('canvas');
      c.width  = Math.max(1, Math.round(iw * ratio));
      c.height = Math.max(1, Math.round(ih * ratio));
      c.getContext('2d').drawImage(el, 0, 0, c.width, c.height);
      return c.toDataURL('image/png');
    } catch (_) { return ''; }
  }

  /* ═══════════════════════════════════════════════════════
     ТЕКСТ
     ═══════════════════════════════════════════════════════ */
  $('addTextBtn').addEventListener('click', () => {
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#e63946';

    const t = new fabric.IText('Введите текст', {
      left: W / 2, top: H / 2,
      originX: 'center', originY: 'center',
      fontFamily: 'Impact', fontSize: 120, fill: '#ffffff',
      fontWeight: 'normal', fontStyle: 'normal', underline: false, textAlign: 'center',
      cornerColor: accent, cornerStrokeColor: '#ffffff', borderColor: accent,
      cornerSize: 12, cornerStyle: 'circle', transparentCorners: false, padding: 6,
      objectCaching: false
    });

    t._fx = defaultFx();
    t._name = 'Текст';
    t._isText = true;
    t._locked = false;

    canvas.add(t);
    canvas.setActiveObject(t);
    canvas.renderAll();
    setTimeout(() => { t.enterEditing(); t.selectAll(); }, 50);
    updateLayers();
  });

  /* ═══════════════════════════════════════════════════════
     ФОН
     ═══════════════════════════════════════════════════════ */
  $('bgImageInput').addEventListener('change', e => {
    const file = e.target.files[0];
    if (!file) return;
    loadBgImageFile(file);
    e.target.value = '';
  });

  function loadBgImageFile(file) {
    const url = URL.createObjectURL(file);
    const rawImg = new Image();
    rawImg.onload = () => {
      URL.revokeObjectURL(url);
      const c = document.createElement('canvas');
      c.width = rawImg.naturalWidth;
      c.height = rawImg.naturalHeight;
      c.getContext('2d').drawImage(rawImg, 0, 0);
      const mime = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png';
      const dataUrl = c.toDataURL(mime, 0.92);
      state.bgDataUrl = dataUrl;
      applyBgDataUrl(dataUrl);
    };
    rawImg.onerror = () => URL.revokeObjectURL(url);
    rawImg.src = url;
  }

  function applyBgDataUrl(dataUrl) {
    fabric.Image.fromURL(dataUrl, img => {
      const scale = Math.max(W / img.width, H / img.height);
      img.set({
        originX: 'center', originY: 'center',
        left: W / 2, top: H / 2,
        scaleX: scale, scaleY: scale
      });
      canvas.setBackgroundImage(img, () => {
        canvas.renderAll();
        $('removeBgBtn').style.display = '';
      });
    });
  }

  $('removeBgBtn').addEventListener('click', () => {
    state.bgDataUrl = null;
    canvas.setBackgroundImage(null, () => canvas.renderAll());
    $('removeBgBtn').style.display = 'none';
  });

  /* ═══════════════════════════════════════════════════════
     ВЫБОР ОБЪЕКТА
     ═══════════════════════════════════════════════════════ */
  canvas.on('selection:created', onSelect);
  canvas.on('selection:updated', onSelect);
  canvas.on('selection:cleared', onSelect);

  function onSelect() {
    const obj = canvas.getActiveObject();

    if (!obj || obj._isGlowClone) {
      noSelectionEl.style.display = '';
      propsPanelEl.style.display = 'none';
      noSelectionFx.style.display = '';
      fxPanel.style.display = 'none';
      updateLayers();
      return;
    }

    noSelectionEl.style.display = 'none';
    propsPanelEl.style.display = '';
    noSelectionFx.style.display = 'none';
    fxPanel.style.display = '';
    textSection.style.display = obj._isText ? '' : 'none';

    syncPositionFields();
    syncTextFields();
    syncFxFields();
    updateLayers();
  }

  function syncPositionFields() {
    const obj = canvas.getActiveObject();
    if (!obj) return;
    state.suppressSync = true;

    posXEl.value = Math.round(obj.left);
    posYEl.value = Math.round(obj.top);
    sizeWEl.value = Math.round(obj.getScaledWidth());
    sizeHEl.value = Math.round(obj.getScaledHeight());

    let angle = Math.round(obj.angle || 0);
    if (angle > 180) angle -= 360;
    rotRange.value = angle;
    rotVal.textContent = angle + '°';

    const op = Math.round((obj.opacity !== undefined ? obj.opacity : 1) * 100);
    opRange.value = op;
    opVal.textContent = op + '%';
    updateSliderFill(rotRange);
    updateSliderFill(opRange);

    state.suppressSync = false;
  }

  function syncTextFields() {
    const obj = canvas.getActiveObject();
    if (!obj || !obj._isText) return;
    state.suppressSync = true;
    fontFamilyEl.value = obj.fontFamily || 'Arial';
    fontSizeEl.value = obj.fontSize || 72;
    textColorEl.value = typeof obj.fill === 'string' ? obj.fill : '#ffffff';
    boldBtn.classList.toggle('active', obj.fontWeight === 'bold');
    italicBtn.classList.toggle('active', obj.fontStyle === 'italic');
    underlineBtn.classList.toggle('active', !!obj.underline);
    state.suppressSync = false;
  }

  function syncFxFields() {
    const obj = canvas.getActiveObject();
    if (!obj || !obj._fx) return;
    state.suppressSync = true;
    const fx = obj._fx;

    brRange.value = fx.brightness; brVal.textContent = fx.brightness;
    coRange.value = fx.contrast;   coVal.textContent = fx.contrast;
    saRange.value = fx.saturation; saVal.textContent = fx.saturation;
    huRange.value = fx.hue;        huVal.textContent = fx.hue + '°';
    tintColorEl.value = fx.tintColor;
    tiRange.value = fx.tintAlpha;  tiVal.textContent = fx.tintAlpha + '%';
    [brRange, coRange, saRange, huRange, tiRange].forEach(updateSliderFill);

    glowEnabled.checked = fx.glow.enabled;
    glowColorEl.value = fx.glow.color;
    glowBlurEl.value = fx.glow.blur;
    glowAlphaEl.value = fx.glow.alpha;
    glowBlurVal.textContent = fx.glow.blur;
    glowAlphaVal.textContent = fx.glow.alpha + '%';
    $('glowPanel').style.display = fx.glow.enabled ? '' : 'none';
    [glowBlurEl, glowAlphaEl].forEach(updateSliderFill);

    shadowEnabled.checked = fx.shadow.enabled;
    shadowColorEl.value = fx.shadow.color;
    shadowBlurEl.value = fx.shadow.blur;
    shadowXEl.value = fx.shadow.offsetX;
    shadowYEl.value = fx.shadow.offsetY;
    shadowAlphaEl.value = fx.shadow.alpha;
    shadowBlurVal.textContent = fx.shadow.blur;
    shadowXVal.textContent = fx.shadow.offsetX;
    shadowYVal.textContent = fx.shadow.offsetY;
    shadowAlphaVal.textContent = fx.shadow.alpha + '%';
    $('shadowPanel').style.display = fx.shadow.enabled ? '' : 'none';
    [shadowBlurEl, shadowXEl, shadowYEl, shadowAlphaEl].forEach(updateSliderFill);

    state.suppressSync = false;
  }

  function updateSliderFill(el) {
    if (!el) return;
    const min = +el.min || 0;
    const max = +el.max || 100;
    const val = +el.value || 0;
    const p = ((val - min) / (max - min)) * 100;
    el.style.setProperty('--p', p + '%');
  }

  /* ═══════════════════════════════════════════════════════
     ПОЗИЦИЯ / РАЗМЕР
     ═══════════════════════════════════════════════════════ */
  posXEl.addEventListener('input', () => {
    if (state.suppressSync) return;
    const o = canvas.getActiveObject(); if (!o || o._locked) return;
    o.set({ left: parseFloat(posXEl.value) || 0 });
    o.setCoords(); syncGlowClone(o); canvas.renderAll();
  });
  posYEl.addEventListener('input', () => {
    if (state.suppressSync) return;
    const o = canvas.getActiveObject(); if (!o || o._locked) return;
    o.set({ top: parseFloat(posYEl.value) || 0 });
    o.setCoords(); syncGlowClone(o); canvas.renderAll();
  });
  sizeWEl.addEventListener('input', () => {
    if (state.suppressSync) return;
    const o = canvas.getActiveObject(); if (!o || o._locked) return;
    const w = parseFloat(sizeWEl.value) || 1;
    o.scaleX = o.scaleX * (w / o.getScaledWidth());
    o.setCoords(); syncGlowClone(o); canvas.renderAll();
  });
  sizeHEl.addEventListener('input', () => {
    if (state.suppressSync) return;
    const o = canvas.getActiveObject(); if (!o || o._locked) return;
    const h = parseFloat(sizeHEl.value) || 1;
    o.scaleY = o.scaleY * (h / o.getScaledHeight());
    o.setCoords(); syncGlowClone(o); canvas.renderAll();
  });

  rotRange.addEventListener('input', () => {
    if (state.suppressSync) return;
    const o = canvas.getActiveObject(); if (!o || o._locked) return;
    const v = parseFloat(rotRange.value);
    o.set({ angle: v });
    o.setCoords(); syncGlowClone(o);
    rotVal.textContent = v + '°';
    updateSliderFill(rotRange);
    canvas.renderAll();
  });

  opRange.addEventListener('input', () => {
    if (state.suppressSync) return;
    const o = canvas.getActiveObject(); if (!o || o._locked) return;
    const v = parseFloat(opRange.value);
    o.set({ opacity: v / 100 });
    syncGlowClone(o);
    opVal.textContent = v + '%';
    updateSliderFill(opRange);
    canvas.renderAll();
  });

  /* ═══════════════════════════════════════════════════════
     ТЕКСТ
     ═══════════════════════════════════════════════════════ */
  fontFamilyEl.addEventListener('change', () => {
    const o = canvas.getActiveObject(); if (!o || !o._isText || o._locked) return;
    o.set('fontFamily', fontFamilyEl.value);
    syncGlowClone(o); updateGlowClone(o); canvas.renderAll();
  });
  fontSizeEl.addEventListener('input', () => {
    const o = canvas.getActiveObject(); if (!o || !o._isText || o._locked) return;
    o.set('fontSize', parseFloat(fontSizeEl.value) || 12);
    o.setCoords(); syncGlowClone(o); updateGlowClone(o); canvas.renderAll();
  });
  textColorEl.addEventListener('input', () => {
    const o = canvas.getActiveObject(); if (!o || !o._isText || o._locked) return;
    o.set('fill', textColorEl.value);
    updateGlowClone(o);
    canvas.renderAll();
  });
  boldBtn.addEventListener('click', () => {
    const o = canvas.getActiveObject(); if (!o || !o._isText || o._locked) return;
    o.set('fontWeight', o.fontWeight === 'bold' ? 'normal' : 'bold');
    boldBtn.classList.toggle('active', o.fontWeight === 'bold');
    syncGlowClone(o); updateGlowClone(o); canvas.renderAll();
  });
  italicBtn.addEventListener('click', () => {
    const o = canvas.getActiveObject(); if (!o || !o._isText || o._locked) return;
    o.set('fontStyle', o.fontStyle === 'italic' ? 'normal' : 'italic');
    italicBtn.classList.toggle('active', o.fontStyle === 'italic');
    syncGlowClone(o); updateGlowClone(o); canvas.renderAll();
  });
  underlineBtn.addEventListener('click', () => {
    const o = canvas.getActiveObject(); if (!o || !o._isText || o._locked) return;
    o.set('underline', !o.underline);
    underlineBtn.classList.toggle('active', !!o.underline);
    canvas.renderAll();
  });
  document.querySelectorAll('[data-align-text]').forEach(btn => {
    btn.addEventListener('click', () => {
      const o = canvas.getActiveObject(); if (!o || !o._isText || o._locked) return;
      o.set('textAlign', btn.dataset.alignText);
      updateGlowClone(o); canvas.renderAll();
    });
  });

  /* ═══════════════════════════════════════════════════════
     ЦВЕТОКОРРЕКЦИЯ
     ═══════════════════════════════════════════════════════ */
  function updateFxFromSliders() {
    const o = canvas.getActiveObject();
    if (!o || !o._fx || o._locked) return;
    o._fx.brightness = parseFloat(brRange.value);
    o._fx.contrast   = parseFloat(coRange.value);
    o._fx.saturation = parseFloat(saRange.value);
    o._fx.hue        = parseFloat(huRange.value);
    o._fx.tintColor  = tintColorEl.value;
    o._fx.tintAlpha  = parseFloat(tiRange.value);

    brVal.textContent = o._fx.brightness;
    coVal.textContent = o._fx.contrast;
    saVal.textContent = o._fx.saturation;
    huVal.textContent = o._fx.hue + '°';
    tiVal.textContent = o._fx.tintAlpha + '%';

    [brRange, coRange, saRange, huRange, tiRange].forEach(updateSliderFill);
    applyFilters(o);
  }

  [brRange, coRange, saRange, huRange, tiRange].forEach(el => {
    el.addEventListener('input', () => { if (!state.suppressSync) updateFxFromSliders(); });
  });
  tintColorEl.addEventListener('input', () => { if (!state.suppressSync) updateFxFromSliders(); });

  /* ═══════════════════════════════════════════════════════
     СВЕТ
     ═══════════════════════════════════════════════════════ */
  glowEnabled.addEventListener('change', () => {
    const o = canvas.getActiveObject(); if (!o || !o._fx || o._locked) return;
    o._fx.glow.enabled = glowEnabled.checked;
    $('glowPanel').style.display = glowEnabled.checked ? '' : 'none';
    updateGlowClone(o);
  });

  [glowColorEl, glowBlurEl, glowAlphaEl].forEach(el => {
    el.addEventListener('input', () => {
      const o = canvas.getActiveObject(); if (!o || !o._fx || o._locked) return;
      const g = o._fx.glow;
      g.color = glowColorEl.value;
      g.blur  = parseFloat(glowBlurEl.value);
      g.alpha = parseFloat(glowAlphaEl.value);
      glowBlurVal.textContent = g.blur;
      glowAlphaVal.textContent = g.alpha + '%';
      [glowBlurEl, glowAlphaEl].forEach(updateSliderFill);
      updateGlowClone(o);
    });
  });

  /* ═══════════════════════════════════════════════════════
     ТЕНЬ
     ═══════════════════════════════════════════════════════ */
  shadowEnabled.addEventListener('change', () => {
    const o = canvas.getActiveObject(); if (!o || !o._fx || o._locked) return;
    o._fx.shadow.enabled = shadowEnabled.checked;
    $('shadowPanel').style.display = shadowEnabled.checked ? '' : 'none';
    applyShadowToObject(o);
    canvas.renderAll();
  });

  [shadowColorEl, shadowBlurEl, shadowXEl, shadowYEl, shadowAlphaEl].forEach(el => {
    el.addEventListener('input', () => {
      const o = canvas.getActiveObject(); if (!o || !o._fx || o._locked) return;
      const s = o._fx.shadow;
      s.color   = shadowColorEl.value;
      s.blur    = parseFloat(shadowBlurEl.value);
      s.offsetX = parseFloat(shadowXEl.value);
      s.offsetY = parseFloat(shadowYEl.value);
      s.alpha   = parseFloat(shadowAlphaEl.value);
      shadowBlurVal.textContent = s.blur;
      shadowXVal.textContent = s.offsetX;
      shadowYVal.textContent = s.offsetY;
      shadowAlphaVal.textContent = s.alpha + '%';
      [shadowBlurEl, shadowXEl, shadowYEl, shadowAlphaEl].forEach(updateSliderFill);
      applyShadowToObject(o);
      canvas.renderAll();
    });
  });

  $('resetFxBtn').addEventListener('click', () => {
    const o = canvas.getActiveObject(); if (!o || !o._fx || o._locked) return;
    o._fx = defaultFx();
    applyFilters(o);
    applyShadowToObject(o);
    updateGlowClone(o);
    syncFxFields();
    canvas.renderAll();
  });

  /* ═══════════════════════════════════════════════════════
     ВЫРАВНИВАНИЕ
     ═══════════════════════════════════════════════════════ */
  document.querySelectorAll('.align-grid button').forEach(btn => {
    btn.addEventListener('click', () => {
      const objs = canvas.getActiveObjects().filter(o => !o._locked);
      if (!objs.length) return;
      objs.forEach(o => alignObject(o, btn.dataset.align));
      canvas.renderAll();
      syncPositionFields();
    });
  });

  function alignObject(obj, align) {
    const b = obj.getBoundingRect(true);
    let dx = 0, dy = 0;
    if (align === 'left')           dx = -b.left;
    else if (align === 'right')     dx = W - (b.left + b.width);
    else if (align === 'center-h')  dx = (W - b.width) / 2 - b.left;
    else if (align === 'top')       dy = -b.top;
    else if (align === 'bottom')    dy = H - (b.top + b.height);
    else if (align === 'center-v')  dy = (H - b.height) / 2 - b.top;

    obj.set({ left: obj.left + dx, top: obj.top + dy });
    obj.setCoords();
    syncGlowClone(obj);
  }

  /* ═══════════════════════════════════════════════════════
     SMART SNAP
     ═══════════════════════════════════════════════════════ */
  function snapObject(obj) {
    const zoom = canvas.getZoom();
    const threshold = SNAP_THRESHOLD / zoom;

    const br = obj.getBoundingRect(true, true);
    const cx = br.left + br.width / 2;
    const cy = br.top + br.height / 2;

    const xTargets = [0, W / 2, W];
    const yTargets = [0, H / 2, H];

    const otherObjs = canvas.getObjects().filter(o =>
      o !== obj && !o._isGlowClone && o.visible !== false
    );
    otherObjs.forEach(o => {
      const b = o.getBoundingRect(true, true);
      xTargets.push(b.left, b.left + b.width / 2, b.left + b.width);
      yTargets.push(b.top, b.top + b.height / 2, b.top + b.height);
    });

    let bestDX = null, bestDistX = Infinity, guideX = null;
    let bestDY = null, bestDistY = Infinity, guideY = null;

    const myXs = [br.left, cx, br.left + br.width];
    const myYs = [br.top, cy, br.top + br.height];

    myXs.forEach(m => {
      xTargets.forEach(t => {
        const d = Math.abs(m - t);
        if (d < threshold && d < bestDistX) {
          bestDistX = d; bestDX = t - m; guideX = t;
        }
      });
    });
    myYs.forEach(m => {
      yTargets.forEach(t => {
        const d = Math.abs(m - t);
        if (d < threshold && d < bestDistY) {
          bestDistY = d; bestDY = t - m; guideY = t;
        }
      });
    });

    if (bestDX !== null) {
      obj.set('left', obj.left + bestDX); obj.setCoords();
      state.guides.v = guideX;
    } else state.guides.v = null;

    if (bestDY !== null) {
      obj.set('top', obj.top + bestDY); obj.setCoords();
      state.guides.h = guideY;
    } else state.guides.h = null;

    syncGlowClone(obj);
    showGuides();
  }

  function showGuides() {
    const zoom = canvas.getZoom();
    if (state.guides.v !== null) {
      guideV.style.display = 'block';
      guideV.style.left = (state.guides.v * zoom) + 'px';
    } else guideV.style.display = 'none';

    if (state.guides.h !== null) {
      guideH.style.display = 'block';
      guideH.style.top = (state.guides.h * zoom) + 'px';
    } else guideH.style.display = 'none';
  }

  function clearGuides() {
    state.guides.v = null;
    state.guides.h = null;
    guideV.style.display = 'none';
    guideH.style.display = 'none';
  }

  /* ═══════════════════════════════════════════════════════
     СОБЫТИЯ
     ═══════════════════════════════════════════════════════ */
  canvas.on('object:moving', opt => {
    if (opt.target._locked) return;
    snapObject(opt.target);
  });
  canvas.on('object:scaling', opt => {
    if (opt.target._locked) return;
    syncGlowClone(opt.target);
  });
  canvas.on('object:rotating', opt => {
    if (opt.target._locked) return;
    syncGlowClone(opt.target);
    syncPositionFields();
  });
  canvas.on('object:modified', () => {
    clearGuides();
    syncPositionFields();
    updateLayers();
    rebuildLayerOrder();
  });
  canvas.on('object:removed', opt => {
    removeGlowClone(opt.target);
    rebuildLayerOrder();
  });
  canvas.on('mouse:up', () => clearGuides());

  canvas.on('mouse:dblclick', opt => {
    const obj = opt.target;
    if (!obj || obj._isGlowClone || obj._locked) return;
    if (obj._isText && !obj.isEditing) return;
    obj.set({ left: W / 2, top: H / 2 });
    obj.setCoords();
    syncGlowClone(obj);
    canvas.renderAll();
    syncPositionFields();
  });

  /* ═══════════════════════════════════════════════════════
     ЗАКРЕПЛЕНИЕ
     ═══════════════════════════════════════════════════════ */
  function applyLock(obj, locked) {
    obj._locked = locked;
    if (locked) {
      obj.set({
        selectable: false, evented: false,
        hoverCursor: 'default',
        hasControls: false, hasBorders: false
      });
      if (canvas.getActiveObject() === obj) {
        canvas.discardActiveObject();
        canvas.renderAll();
        onSelect();
      }
    } else {
      obj.set({
        selectable: true, evented: true, hoverCursor: 'move',
        hasControls: true, hasBorders: true
      });
    }
    canvas.renderAll();
  }

  /* ═══════════════════════════════════════════════════════
     СЛОИ
     ═══════════════════════════════════════════════════════ */
  function updateLayers() {
    layersListEl.innerHTML = '';
    const objs = canvas.getObjects().filter(o => !o._isGlowClone);
    if (!objs.length) {
      layersListEl.innerHTML = `
        <div class="empty-hint" style="padding:24px 16px">
          <div class="empty-icon">🖼</div>
          <p>Пока нет слоёв</p>
          <p class="dim">Добавьте изображение из левой панели</p>
        </div>`;
      return;
    }

    const active = canvas.getActiveObject();

    for (let i = objs.length - 1; i >= 0; i--) {
      const o = objs[i];
      const el = document.createElement('div');
      el.className = 'layer-item' + (o === active ? ' active' : '') + (o._locked ? ' locked' : '');
      el.dataset.layerIndex = i;

      const img = document.createElement('img');
      if (o._thumbUrl) img.src = o._thumbUrl;
      el.appendChild(img);

      const name = document.createElement('div');
      name.className = 'name';
      name.title = 'Двойной клик — переименовать';

      if (o._locked) {
        const lock = document.createElement('span');
        lock.className = 'lock-icon';
        lock.textContent = '🔒';
        name.appendChild(lock);
      }

      const nameText = document.createElement('span');
      nameText.style.cssText = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;';
      nameText.textContent = o._name || (o.type + ' ' + (i + 1));
      name.appendChild(nameText);

      name.addEventListener('dblclick', ev => {
        ev.stopPropagation();
        ev.preventDefault();
        if (o._locked) return;
        startRenameLayer(o, name, nameText);
      });

      el.appendChild(name);

      const ctrls = document.createElement('div');
      ctrls.className = 'controls';

      const lockBtn = document.createElement('button');
      lockBtn.className = 'lock-toggle' + (o._locked ? ' active' : '');
      lockBtn.title = o._locked ? 'Разблокировать' : 'Закрепить слой';
      lockBtn.dataset.act = 'lock';
      lockBtn.textContent = o._locked ? '🔒' : '🔓';
      ctrls.appendChild(lockBtn);

      const dupBtn = document.createElement('button');
      dupBtn.className = 'dup';
      dupBtn.title = 'Дублировать слой';
      dupBtn.dataset.act = 'duplicate';
      dupBtn.textContent = '⧉';
      ctrls.appendChild(dupBtn);

      const upBtn = document.createElement('button');
      upBtn.title = 'Выше';
      upBtn.dataset.act = 'up';
      upBtn.textContent = '▲';
      ctrls.appendChild(upBtn);

      const downBtn = document.createElement('button');
      downBtn.title = 'Ниже';
      downBtn.dataset.act = 'down';
      downBtn.textContent = '▼';
      ctrls.appendChild(downBtn);

      const delBtn = document.createElement('button');
      delBtn.className = 'del';
      delBtn.title = 'Удалить';
      delBtn.dataset.act = 'del';
      delBtn.textContent = '✕';
      ctrls.appendChild(delBtn);

      el.appendChild(ctrls);

      el.addEventListener('click', ev => {
        const act = ev.target.dataset && ev.target.dataset.act;
        if (act) {
          ev.stopPropagation();
          if (act === 'lock') {
            applyLock(o, !o._locked);
            updateLayers();
            return;
          }
          if (act === 'duplicate') {
            duplicateObject(o);
            return;
          }
          if (act === 'up')       { moveLayer(o, 'up'); return; }
          else if (act === 'down') { moveLayer(o, 'down'); return; }
          else if (act === 'del') {
            removeGlowClone(o);
            canvas.remove(o);
            canvas.discardActiveObject();
            canvas.renderAll();
            onSelect();
            rebuildLayerOrder();
            return;
          }
          rebuildLayerOrder();
          updateLayers();
          return;
        }
        if (o._locked) return;
        canvas.setActiveObject(o);
        canvas.renderAll();
        onSelect();
      });

      layersListEl.appendChild(el);
    }
  }

  /* ═══════════════════════════════════════════════════════
     ДУБЛИРОВАНИЕ СЛОЯ
     ═══════════════════════════════════════════════════════ */
  function duplicateObject(src) {
    if (!src || src._isGlowClone) return;

    const srcFx = src._fx ? JSON.parse(JSON.stringify(src._fx)) : defaultFx();

    src.clone(cloned => {
      cloned.set({
        left: src.left + 32,
        top: src.top + 32,
        angle: src.angle,
        scaleX: src.scaleX,
        scaleY: src.scaleY,
        flipX: src.flipX,
        flipY: src.flipY,
        skewX: src.skewX,
        skewY: src.skewY,
        opacity: src.opacity !== undefined ? src.opacity : 1,
        originX: src.originX,
        originY: src.originY,
        objectCaching: false,
        selectable: true,
        evented: true,
        hasControls: true,
        hasBorders: true,
        hoverCursor: 'move'
      });

      cloned._fx = srcFx;

      const baseName = (src._name || 'Объект').replace(/\s*копия(\s+\d+)?$/, '');
      cloned._name = baseName + ' копия';
      cloned._thumbUrl = src._thumbUrl || '';
      cloned._isText = !!src._isText;
      cloned._locked = false;
      cloned._glowClone = null;
      cloned._isGlowClone = false;

      const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#e63946';
      cloned.set({ cornerColor: accent, borderColor: accent });

      canvas.add(cloned);

      if (!cloned._isText) applyFilters(cloned);
      applyShadowToObject(cloned);

      if (cloned._fx.glow && cloned._fx.glow.enabled) {
        updateGlowClone(cloned);
      }

      canvas.setActiveObject(cloned);
      canvas.renderAll();

      setTimeout(() => {
        rebuildLayerOrder();
      }, 60);

      updateLayers();
      onSelect();
    }, ['_fx', '_isText', '_thumbUrl', '_name']);
  }

  /* ═══════════════════════════════════════════════════════
     ПЕРЕИМЕНОВАНИЕ СЛОЯ
     ═══════════════════════════════════════════════════════ */
  function startRenameLayer(obj, nameContainer, nameEl) {
    if (!obj) return;

    const current = obj._name || '';
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'layer-name-input';
    input.value = current;
    input.spellcheck = false;

    nameContainer.replaceChild(input, nameEl);
    input.focus();
    input.select();

    let cancelled = false;
    let committed = false;

    const commit = () => {
      if (committed) return;
      committed = true;
      if (!cancelled) {
        const v = input.value.trim();
        obj._name = v || current || 'Без имени';
      }
      updateLayers();
    };

    input.addEventListener('mousedown', e => e.stopPropagation());
    input.addEventListener('click', e => e.stopPropagation());
    input.addEventListener('dblclick', e => e.stopPropagation());
    input.addEventListener('blur', commit);

    input.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        e.preventDefault();
        input.blur();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        cancelled = true;
        input.blur();
      }
    });
  }

  /* ═══════════════════════════════════════════════════════
     ФОН ХОЛСТА
     ═══════════════════════════════════════════════════════ */
  bgColorEl.addEventListener('input', () => {
    if (bgTransparentEl.checked) return;
    if (canvas.backgroundImage) return;
    canvas.setBackgroundColor(bgColorEl.value, () => canvas.renderAll());
  });
  bgTransparentEl.addEventListener('change', () => {
    canvas.setBackgroundColor(
      bgTransparentEl.checked ? null : bgColorEl.value,
      () => canvas.renderAll()
    );
  });

  /* ═══════════════════════════════════════════════════════
     ТАБЫ
     ═══════════════════════════════════════════════════════ */
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      document.querySelectorAll('.tab-content').forEach(c => c.style.display = 'none');
      $('tab-' + tab.dataset.tab).style.display = '';
      updateLayers();
    });
  });

  /* ═══════════════════════════════════════════════════════
     СОХРАНЕНИЕ / ЗАГРУЗКА ПРОЕКТА
     ═══════════════════════════════════════════════════════ */
  const PROJECT_PROPS = ['_fx', '_name', '_isText', '_thumbUrl', '_locked'];

  $('saveBtn').addEventListener('click', () => {
    const clones = [];
    canvas.getObjects().forEach(o => { if (o._isGlowClone) clones.push(o); });
    clones.forEach(c => canvas.remove(c));

    const json = canvas.toJSON(PROJECT_PROPS);

    clones.forEach(c => canvas.add(c));
    rebuildLayerOrder();

    const project = {
      version: 2,
      date: new Date().toISOString(),
      canvas: json,
      bgDataUrl: state.bgDataUrl || null
    };

    const blob = new Blob([JSON.stringify(project)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const ts = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    a.download = `project-${ts}.json`;
    a.href = url;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  $('loadInput').addEventListener('change', e => {
    const file = e.target.files[0];
    if (!file) return;
    loadProjectFile(file);
    e.target.value = '';
  });

  function loadProjectFile(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        applyProject(data);
      } catch (err) {
        alert('Ошибка при чтении проекта: ' + err.message);
      }
    };
    reader.readAsText(file);
  }

  function applyProject(data) {
    canvas.getObjects().forEach(o => { o._glowClone = null; o._isGlowClone = false; });
    canvas.clear();
    canvas.setBackgroundColor(
      bgTransparentEl.checked ? null : bgColorEl.value,
      () => {}
    );

    const canvasJson = data.canvas || data;

    canvas.loadFromJSON(canvasJson, () => {
      const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();

      canvas.getObjects().forEach(o => {
        if (!o._fx) o._fx = defaultFx();
        o.objectCaching = false;
        o.set({ cornerColor: accent, borderColor: accent });

        if (!o._isText) applyFilters(o);
        applyShadowToObject(o);

        if (o._locked) applyLock(o, true);
      });

      if (data.bgDataUrl) {
        state.bgDataUrl = data.bgDataUrl;
        applyBgDataUrl(data.bgDataUrl);
      } else if (canvas.backgroundImage) {
        state.bgDataUrl = null;
        $('removeBgBtn').style.display = '';
      } else {
        state.bgDataUrl = null;
        $('removeBgBtn').style.display = 'none';
      }

      canvas.renderAll();

      canvas.getObjects().forEach(o => {
        if (!o._isGlowClone && o._fx && o._fx.glow && o._fx.glow.enabled) {
          updateGlowClone(o);
        }
      });

      setTimeout(() => {
        rebuildLayerOrder();
      }, 100);

      onSelect();
      updateLayers();
    });
  }

  /* ═══════════════════════════════════════════════════════
     КНОПКИ HEADER
     ═══════════════════════════════════════════════════════ */
  $('clearBtn').addEventListener('click', () => {
    const objs = canvas.getObjects();
    if (!objs.length) return;
    if (!confirm('Удалить все объекты с холста?')) return;

    objs.forEach(o => { if (o._glowClone) canvas.remove(o._glowClone); });
    canvas.clear();
    canvas.setBackgroundColor(
      bgTransparentEl.checked ? null : bgColorEl.value,
      () => canvas.renderAll()
    );
    if (state.bgDataUrl) applyBgDataUrl(state.bgDataUrl);
    rebuildLayerOrder();
    onSelect();
    updateLayers();
  });

  /* ═══════════════════════════════════════════════════════
     ЭКСПОРТ 1920×1080
     ═══════════════════════════════════════════════════════ */
  $('downloadBtn').addEventListener('click', () => {
    canvas.discardActiveObject();
    clearGuides();

    canvas.getObjects().forEach(o => {
      if (!o._isGlowClone && o._glowClone) syncGlowClone(o);
    });
    rebuildLayerOrder();

    const zoom = canvas.getZoom();
    const multiplier = 1 / zoom;

    const caches = canvas.getObjects().map(o => ({ obj: o, v: o.objectCaching }));
    caches.forEach(({ obj }) => { obj.objectCaching = false; });

    const dataURL = canvas.toDataURL({
      format: 'png',
      quality: 1,
      multiplier,
      enableRetinaScaling: false
    });

    caches.forEach(({ obj, v }) => { obj.objectCaching = v; });
    canvas.renderAll();

    const a = document.createElement('a');
    const ts = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    a.download = `preview-1920x1080-${ts}.png`;
    a.href = dataURL;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  });

  /* ═══════════════════════════════════════════════════════
     DRAG & DROP
     ═══════════════════════════════════════════════════════ */
  wrapper.addEventListener('dragover', e => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  });
  wrapper.addEventListener('drop', e => {
    e.preventDefault();
    if (!state.dragFile) return;
    const rect = canvas.upperCanvasEl.getBoundingClientRect();
    const zoom = canvas.getZoom();
    const x = (e.clientX - rect.left) / zoom;
    const y = (e.clientY - rect.top) / zoom;
    addImageFromFile(state.dragFile, x, y);
    state.dragFile = null;
  });

  /* ═══════════════════════════════════════════════════════
     КЛАВИШИ
     ═══════════════════════════════════════════════════════ */
  document.addEventListener('keydown', e => {
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

    const active = canvas.getActiveObject();
    if (active && active.isEditing) return;

    const objs = canvas.getActiveObjects().filter(o => !o._locked);
    if (!objs.length) return;

    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      objs.forEach(o => { removeGlowClone(o); canvas.remove(o); });
      canvas.discardActiveObject();
      canvas.renderAll();
      onSelect();
      rebuildLayerOrder();
      return;
    }

    const step = e.shiftKey ? 10 : 1;
    let dx = 0, dy = 0;
    if (e.key === 'ArrowLeft')       dx = -step;
    else if (e.key === 'ArrowRight') dx = step;
    else if (e.key === 'ArrowUp')    dy = -step;
    else if (e.key === 'ArrowDown')  dy = step;
    else return;

    e.preventDefault();
    objs.forEach(o => {
      o.set({ left: o.left + dx, top: o.top + dy });
      o.setCoords(); syncGlowClone(o);
    });
    canvas.renderAll();
    syncPositionFields();
  });

  /* ═══════════════════════════════════════════════════════
     ИНИЦИАЛИЗАЦИЯ
     ═══════════════════════════════════════════════════════ */
  canvas.setBackgroundColor(bgColorEl.value, () => {
    canvas.renderAll();
    updateLayers();
    [brRange, coRange, saRange, huRange, tiRange,
     glowBlurEl, glowAlphaEl,
     shadowBlurEl, shadowXEl, shadowYEl, shadowAlphaEl,
     rotRange, opRange].forEach(updateSliderFill);
  });

})();