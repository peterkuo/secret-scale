'use strict';

// ---------- Pure deterministic logic helpers (testable in Node) ----------
function dealUniqueNumbers(totalCards, rng = Math.random) {
  if (!Number.isInteger(totalCards) || totalCards < 1 || totalCards > 100) {
    throw RangeError('totalCards must be an integer between 1 and 100');
  }
  const pool = Array.from({ length: 100 }, (_, i) => i + 1);
  for (let i = 0; i < totalCards; i++) {
    const j = i + Math.floor(rng() * (pool.length - i));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  return pool.slice(0, totalCards);
}

function evaluateRevealSequence(values) {
  const breaks = [];
  let maxStreak = 0;
  let currentStreak = 0;
  let openingSafe = 0;
  let brokeYet = false;
  for (let i = 0; i < values.length; i++) {
    if (i === 0) {
      currentStreak = 1;
      maxStreak = 1;
      openingSafe = 1;
      continue;
    }
    if (values[i] < values[i - 1]) {
      breaks.push({
        index: i,
        prev: values[i - 1],
        curr: values[i],
        diff: values[i - 1] - values[i]
      });
      brokeYet = true;
      currentStreak = 1;
    } else {
      currentStreak++;
      if (!brokeYet) openingSafe++;
      if (currentStreak > maxStreak) maxStreak = currentStreak;
    }
  }
  return {
    perfect: breaks.length === 0,
    breaks,
    breakCount: breaks.length,
    openingStreak: openingSafe,
    maxStreak
  };
}

function formatText(tpl, vars) {
  return String(tpl || '').replace(/\{(\w+)\}/g, (_, k) =>
    Object.hasOwn(vars || {}, k) ? String(vars[k]) : ''
  );
}

// ---------- Browser Application ----------
if (typeof document !== 'undefined') {
  const el = id => document.getElementById(id);
  const KEY_LANG = 'secret-scale.language';
  const KEY_CONFIG = 'secret-scale.config';
  const KEY_CUSTOM = 'secret-scale.custom';
  const KEY_SOUND = 'secret-scale.sound';

  const DEFAULT_MIN_PLAYERS = 3;
  const DEFAULT_MAX_PLAYERS = 10;

  let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
  try { choice ||= matchLanguage(localStorage.getItem(KEY_LANG)); } catch {}

  let soundEnabled = true;
  try {
    const savedSound = localStorage.getItem(KEY_SOUND);
    if (savedSound === '0') soundEnabled = false;
  } catch {}

  let customRaw = '';
  try { customRaw = localStorage.getItem(KEY_CUSTOM) || ''; } catch {}

  function defaultNames() {
    return Array.from({ length: DEFAULT_MAX_PLAYERS }, (_, i) => '');
  }

  function loadConfig() {
    const fallback = { playerCount: 4, cardsPerPlayer: 1, packId: 'mix', customNames: defaultNames() };
    try {
      const raw = localStorage.getItem(KEY_CONFIG);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return fallback;
      const playerCount = Number.isInteger(parsed.playerCount)
        ? Math.min(DEFAULT_MAX_PLAYERS, Math.max(DEFAULT_MIN_PLAYERS, parsed.playerCount))
        : 4;
      const cardsPerPlayer = parsed.cardsPerPlayer === 2 ? 2 : 1;
      const validPacks = new Set(['mix', 'camp', 'family', 'food', 'work', 'kids', 'custom']);
      const packId = validPacks.has(parsed.packId) ? parsed.packId : 'mix';
      const customNames = Array.from({ length: DEFAULT_MAX_PLAYERS }, (_, i) => {
        const val = Array.isArray(parsed.customNames) ? parsed.customNames[i] : '';
        return typeof val === 'string' ? val.slice(0, 18) : '';
      });
      return { playerCount, cardsPerPlayer, packId, customNames };
    } catch {
      return fallback;
    }
  }

  let config = loadConfig();

  // Game runtime state
  let phase = 'setup'; // setup | deal | discuss | reveal
  let players = [];    // [{ id, name, cards: [{ cardId, label, value }] }]
  let dealIndex = 0;
  let peekedCurrent = false;
  let activeTopic = null;
  let topicHistory = new Set();
  let orderCards = []; // [{ cardId, playerIndex, playerName, slotTag, value }]
  let selectedSwapCardId = null;
  let revealedCount = 0;
  let namesExpanded = false;
  let repeekPlayerIdx = 0;
  let toastTimer = null;
  let audioCtx = null;

  // Exposed for site.js update guard
  const isRoundActive = () => phase !== 'setup';
  window.__secretScaleRoundActive = isRoundActive;

  // ---------- Persistence helpers ----------
  function saveConfig() {
    try { localStorage.setItem(KEY_CONFIG, JSON.stringify(config)); } catch {}
  }
  function saveSound() {
    try { localStorage.setItem(KEY_SOUND, soundEnabled ? '1' : '0'); } catch {}
  }
  function saveCustom() {
    try {
      if (customRaw.trim()) localStorage.setItem(KEY_CUSTOM, customRaw);
      else localStorage.removeItem(KEY_CUSTOM);
    } catch {}
  }

  // ---------- Language helpers ----------
  function currentSystemLang() {
    return choice || detectLanguage(navigator.languages, navigator.language);
  }
  function ui() {
    return UI_TEXT[getUiLang(currentSystemLang())];
  }
  function sys() {
    return messages[currentSystemLang()];
  }
  function defaultPlayerName(index) {
    return ui().defaultPlayerPrefix + (index + 1);
  }
  function getPlayerName(index) {
    const custom = (config.customNames[index] || '').trim();
    return custom || defaultPlayerName(index);
  }

  // ---------- Pure WebAudio synthesis ----------
  function ensureAudio() {
    if (!soundEnabled) return null;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) {
      try { audioCtx = new Ctx(); } catch { return null; }
    }
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function playTone(freq, duration, type = 'triangle', gainPeak = 0.08, delay = 0) {
    const ctx = ensureAudio();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {}
  }

  function playTick() {
    playTone(540, 0.045, 'triangle', 0.045);
  }

  function playPeek() {
    playTone(320, 0.07, 'sine', 0.05);
    playTone(480, 0.09, 'sine', 0.04, 0.03);
  }

  function playHide() {
    playTone(360, 0.06, 'sine', 0.04);
    playTone(230, 0.08, 'sine', 0.035, 0.03);
  }

  function playDeal() {
    [330, 392, 494].forEach((f, idx) => playTone(f, 0.08, 'triangle', 0.05, idx * 0.045));
  }

  function playFlipByValue(value) {
    // Map 1..100 logarithmically onto 220Hz..880Hz rising tone
    const ratio = (Math.max(1, Math.min(100, value)) - 1) / 99;
    const freq = 220 * Math.pow(4, ratio);
    playTone(freq, 0.16, 'triangle', 0.095, 0);
    playTone(freq * 1.5, 0.11, 'sine', 0.035, 0.02);
  }

  function playBust() {
    playTone(170, 0.28, 'sawtooth', 0.055, 0);
    playTone(126, 0.36, 'sawtooth', 0.06, 0.12);
    try { navigator.vibrate?.([80, 40, 110]); } catch {}
  }

  function playVictoryChoir() {
    // Warm multi-voice choir chord: C4 - E4 - G4 - B4 - C5 with gentle detune
    const notes = [261.63, 329.63, 392.0, 493.88, 523.25];
    notes.forEach((freq, idx) => {
      const start = idx * 0.075;
      playTone(freq, 1.35, 'triangle', 0.055, start);
      playTone(freq * 1.004, 1.25, 'sine', 0.035, start + 0.02);
      playTone(freq * 0.996, 1.25, 'sine', 0.03, start + 0.025);
    });
    try { navigator.vibrate?.([45, 30, 45, 30, 90]); } catch {}
  }

  // ---------- Toast ----------
  function showToast(msg) {
    const node = el('toast');
    node.textContent = msg;
    node.classList.add('show');
    try { node.showPopover?.(); } catch {}
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      node.classList.remove('show');
      try { node.hidePopover?.(); } catch {}
    }, 1900);
  }

  // ---------- Secret hide & tab-switch lock ----------
  function setPeekVisible(vaultId, coverId, secretId, visible) {
    const vault = el(vaultId);
    const cover = el(coverId);
    const secret = el(secretId);
    if (!vault || !cover || !secret) return;
    vault.classList.toggle('peeking', visible);
    cover.hidden = visible;
    secret.hidden = !visible;
  }

  function hideAllSecretsNow() {
    setPeekVisible('btnHoldPeek', 'peekCover', 'peekSecret', false);
    setPeekVisible('btnRepeekHold', 'repeekCover', 'repeekSecret', false);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') hideAllSecretsNow();
  });
  window.addEventListener('pagehide', hideAllSecretsNow);
  window.addEventListener('blur', hideAllSecretsNow);
  window.addEventListener('resize', hideAllSecretsNow);

  // ---------- Screen switcher ----------
  function showScreen(name) {
    hideAllSecretsNow();
    phase = name;
    for (const key of ['setup', 'deal', 'discuss', 'reveal']) {
      el('screen-' + key).classList.toggle('active', key === name);
    }
    el('btnRestartTop').hidden = name === 'setup';
    if (name !== 'discuss') {
      const sticky = el('stickyTopicBar');
      if (sticky) sticky.hidden = true;
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  // ---------- Render helpers ----------
  function makeEl(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function buildSecretTiles(container, cards) {
    const t = ui();
    container.replaceChildren();
    for (const card of cards) {
      const tile = makeEl('span', 'secret-tile');
      const label = cards.length === 1 ? t.secretSingle : (card.slotTag === 'A' ? t.secretCardA : t.secretCardB);
      tile.append(makeEl('span', 'secret-tile-label', label));
      tile.append(makeEl('strong', 'secret-tile-num', String(card.value)));
      const gauge = makeEl('span', 'mini-gauge');
      const bar = makeEl('span', 'mini-gauge-bar');
      bar.style.width = card.value + '%';
      gauge.append(bar);
      const ends = makeEl('span', 'mini-gauge-ends');
      ends.append(makeEl('span', '', '1'), makeEl('span', '', '100'));
      tile.append(gauge, ends);
      container.append(tile);
    }
  }

  function updateSoundButton() {
    const t = ui();
    const btn = el('btnSound');
    btn.setAttribute('aria-pressed', String(soundEnabled));
    btn.setAttribute('aria-label', soundEnabled ? t.soundOn : t.soundOff);
    el('iconSoundOn').hidden = !soundEnabled;
    el('iconSoundOff').hidden = soundEnabled;
  }

  // ---------- Topic deck ----------
  function getAvailableTopics(packId) {
    const lang = getUiLang(currentSystemLang());
    const customList = parseCustomTopics(customRaw, lang);
    if (packId === 'custom') return customList;
    if (packId === 'mix') return [...getBuiltinTopics('mix', lang), ...customList];
    return getBuiltinTopics(packId, lang);
  }

  function pickNextTopic() {
    let pool = getAvailableTopics(config.packId);
    if (!pool.length) {
      config.packId = 'mix';
      pool = getAvailableTopics('mix');
    }
    let candidates = pool.filter(item => !topicHistory.has(item.prompt));
    if (!candidates.length) {
      topicHistory.clear();
      candidates = pool;
    }
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    topicHistory.add(chosen.prompt);
    return chosen;
  }

  // ---------- Render setup ----------
  function renderSetup() {
    const t = ui();
    const cardsTotal = config.playerCount * config.cardsPerPlayer;
    el('valPlayers').textContent = String(config.playerCount);
    el('btnPlayersMinus').disabled = config.playerCount <= DEFAULT_MIN_PLAYERS;
    el('btnPlayersPlus').disabled = config.playerCount >= DEFAULT_MAX_PLAYERS;
    el('playersHint').textContent = config.cardsPerPlayer === 2
      ? formatText(t.playersHintDouble, { n: config.playerCount, cards: cardsTotal })
      : formatText(t.playersHintStandard, { n: config.playerCount, cards: cardsTotal });

    const std = el('btnDiffStandard');
    const dbl = el('btnDiffDouble');
    std.classList.toggle('active', config.cardsPerPlayer === 1);
    std.setAttribute('aria-checked', String(config.cardsPerPlayer === 1));
    dbl.classList.toggle('active', config.cardsPerPlayer === 2);
    dbl.setAttribute('aria-checked', String(config.cardsPerPlayer === 2));

    // Player nickname inputs (collapsed by default for compact first screen)
    const filledNames = config.customNames.slice(0, config.playerCount).filter(n => (n || '').trim()).length;
    el('namesToggleLabel').textContent = filledNames > 0
      ? formatText(t.editNamesCustom, { filled: filledNames, n: config.playerCount })
      : formatText(t.editNamesDefault, { n: config.playerCount });
    el('btnToggleNames').setAttribute('aria-expanded', String(namesExpanded));
    const grid = el('playerNamesGrid');
    grid.hidden = !namesExpanded;
    grid.replaceChildren();
    for (let i = 0; i < config.playerCount; i++) {
      const wrap = makeEl('label', 'player-name-field');
      wrap.append(makeEl('span', 'player-index', String(i + 1)));
      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'player-name-input';
      input.maxLength = 18;
      input.value = config.customNames[i] || '';
      input.placeholder = defaultPlayerName(i);
      input.setAttribute('aria-label', formatText(t.editNameAria, { name: defaultPlayerName(i) }));
      input.addEventListener('input', () => {
        config.customNames[i] = input.value.slice(0, 18);
        saveConfig();
        const filledNow = config.customNames.slice(0, config.playerCount).filter(n => (n || '').trim()).length;
        el('namesToggleLabel').textContent = filledNow > 0
          ? formatText(ui().editNamesCustom, { filled: filledNow, n: config.playerCount })
          : formatText(ui().editNamesDefault, { n: config.playerCount });
      });
      wrap.append(input);
      grid.append(wrap);
    }

    // Packs
    const lang = getUiLang(currentSystemLang());
    const customList = parseCustomTopics(customRaw, lang);
    const totalBuiltin = PACK_META.reduce((s, p) => s + p.count, 0);
    if (config.packId === 'custom' && customList.length === 0) {
      config.packId = 'mix';
      saveConfig();
    }

    const packGrid = el('packGrid');
    packGrid.replaceChildren();
    const packEntries = [
      { id: 'mix', count: totalBuiltin + customList.length },
      ...PACK_META.map(p => ({ id: p.id, count: p.count })),
      { id: 'custom', count: customList.length }
    ];
    for (const item of packEntries) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pack-btn' + (config.packId === item.id ? ' active' : '');
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', String(config.packId === item.id));
      if (item.id === 'custom' && item.count === 0) btn.disabled = true;
      btn.append(makeEl('strong', '', getPackLabel(item.id, lang)));
      const countText = item.id === 'custom'
        ? formatText(t.customPackCount, { n: item.count })
        : formatText(t.packCountHint, { n: item.count });
      btn.append(makeEl('span', '', countText));
      btn.addEventListener('click', () => {
        playTick();
        config.packId = item.id;
        saveConfig();
        renderSetup();
      });
      packGrid.append(btn);
    }

    const activeCount = getAvailableTopics(config.packId).length;
    el('packHint').textContent = formatText(t.packCountHint, { n: activeCount });
    el('customTip').textContent = customList.length
      ? formatText(t.customStatusCount, { n: customList.length })
      : t.customEmptyHint;
  }

  // ---------- Start round & deal ----------
  function startNewRound() {
    hideAllSecretsNow();
    const totalCards = config.playerCount * config.cardsPerPlayer;
    const nums = dealUniqueNumbers(totalCards);
    players = [];
    orderCards = [];
    let cursor = 0;
    for (let i = 0; i < config.playerCount; i++) {
      const pName = getPlayerName(i);
      const cards = [];
      for (let c = 0; c < config.cardsPerPlayer; c++) {
        const slotTag = config.cardsPerPlayer === 2 ? (c === 0 ? 'A' : 'B') : '';
        const card = {
          cardId: `p${i}-c${c}`,
          playerIndex: i,
          playerName: pName,
          slotTag,
          value: nums[cursor++]
        };
        cards.push(card);
        orderCards.push(card);
      }
      players.push({ index: i, name: pName, cards });
    }
    dealIndex = 0;
    peekedCurrent = false;
    selectedSwapCardId = null;
    revealedCount = 0;
    activeTopic = pickNextTopic();
    playDeal();
    renderDeal();
    showScreen('deal');
  }

  // ---------- Render deal ----------
  function renderDeal() {
    const t = ui();
    const p = players[dealIndex];
    if (!p) return;
    hideAllSecretsNow();
    el('dealProgress').textContent = formatText(t.dealProgress, { i: dealIndex + 1, total: players.length });
    el('dealProgressBar').style.width = Math.round(((dealIndex + (peekedCurrent ? 1 : 0)) / players.length) * 100) + '%';
    el('dealTitle').textContent = formatText(t.dealPassTitle, { name: p.name });
    buildSecretTiles(el('peekNumbersContainer'), p.cards);
    const isLast = dealIndex >= players.length - 1;
    el('dealNextLabel').textContent = isLast ? t.dealFinishBtn : t.dealNextBtn;
    el('btnDealNext').disabled = !peekedCurrent;
    el('peekStateNote').textContent = peekedCurrent ? t.peekedOnce : t.dealNeedPeek;
  }

  function bindHoldToPeek(btnId, coverId, secretId, onReveal) {
    const btn = el(btnId);
    const show = evt => {
      if (evt.type === 'pointerdown' && evt.button !== undefined && evt.button !== 0 && evt.pointerType === 'mouse') return;
      if (evt.cancelable) evt.preventDefault();
      if (btn.classList.contains('peeking')) return;
      setPeekVisible(btnId, coverId, secretId, true);
      playPeek();
      onReveal?.();
    };
    const hide = () => {
      if (!btn.classList.contains('peeking')) return;
      setPeekVisible(btnId, coverId, secretId, false);
      playHide();
    };
    btn.addEventListener('pointerdown', show);
    btn.addEventListener('pointerup', hide);
    btn.addEventListener('pointercancel', hide);
    btn.addEventListener('pointerleave', hide);
    btn.addEventListener('keydown', evt => {
      if ((evt.key === ' ' || evt.key === 'Enter') && !evt.repeat) show(evt);
    });
    btn.addEventListener('keyup', evt => {
      if (evt.key === ' ' || evt.key === 'Enter') hide();
    });
    btn.addEventListener('blur', hide);
    btn.addEventListener('contextmenu', evt => evt.preventDefault());
  }

  // ---------- Discuss & order ----------
  function renderDiscussTopic() {
    if (!activeTopic) return;
    const lang = getUiLang(currentSystemLang());
    const t = ui();
    const packLabel = activeTopic.pack === 'custom'
      ? t.customPackName
      : getPackLabel(activeTopic.pack, lang);
    el('topicPackBadge').textContent = t.discussTag + ' · ' + packLabel;
    el('topicPromptText').textContent = activeTopic.prompt;
    el('topicLowLabel').textContent = activeTopic.low;
    el('topicHighLabel').textContent = activeTopic.high;
    el('stickyTopicPrompt').textContent = activeTopic.prompt;
    el('stickyTopicLow').textContent = activeTopic.low;
    el('stickyTopicHigh').textContent = activeTopic.high;
  }

  if (typeof IntersectionObserver !== 'undefined') {
    const topicObserver = new IntersectionObserver(entries => {
      const entry = entries[0];
      const sticky = el('stickyTopicBar');
      if (!sticky) return;
      const showSticky = phase === 'discuss' && entry && !entry.isIntersecting;
      sticky.hidden = !showSticky;
      sticky.setAttribute('aria-hidden', String(!showSticky));
    }, { threshold: 0 });
    const topicCardNode = el('discussTopicCard');
    if (topicCardNode) topicObserver.observe(topicCardNode);
  }

  function swapOrderIndices(a, b) {
    if (a < 0 || b < 0 || a >= orderCards.length || b >= orderCards.length || a === b) return;
    const tmp = orderCards[a];
    orderCards[a] = orderCards[b];
    orderCards[b] = tmp;
    playTick();
    renderOrderList();
  }

  let dragSourceIndex = null;

  function renderOrderList() {
    const t = ui();
    const list = el('orderList');
    list.replaceChildren();

    const selectedItem = orderCards.find(c => c.cardId === selectedSwapCardId);
    el('orderHintText').textContent = selectedItem
      ? formatText(t.swapSelectedHint, {
          name: selectedItem.playerName + (selectedItem.slotTag ? ' · ' + selectedItem.slotTag : '')
        })
      : t.orderHint;

    orderCards.forEach((card, idx) => {
      const displayName = card.playerName + (card.slotTag ? ' · ' + card.slotTag : '');
      const li = makeEl('li', 'order-item' + (card.cardId === selectedSwapCardId ? ' selected' : ''));
      li.draggable = true;
      li.dataset.index = String(idx);

      li.addEventListener('dragstart', evt => {
        dragSourceIndex = idx;
        li.classList.add('dragging');
        if (evt.dataTransfer) {
          evt.dataTransfer.effectAllowed = 'move';
          evt.dataTransfer.setData('text/plain', String(idx));
        }
      });
      li.addEventListener('dragend', () => {
        dragSourceIndex = null;
        for (const row of list.children) row.classList.remove('dragging', 'drag-over');
      });
      li.addEventListener('dragover', evt => {
        evt.preventDefault();
        if (dragSourceIndex !== null && dragSourceIndex !== idx) li.classList.add('drag-over');
      });
      li.addEventListener('dragleave', () => li.classList.remove('drag-over'));
      li.addEventListener('drop', evt => {
        evt.preventDefault();
        li.classList.remove('drag-over');
        if (dragSourceIndex !== null && dragSourceIndex !== idx) {
          const moved = orderCards.splice(dragSourceIndex, 1)[0];
          orderCards.splice(idx, 0, moved);
          dragSourceIndex = null;
          selectedSwapCardId = null;
          playTick();
          renderOrderList();
        }
      });

      const selectBtn = document.createElement('button');
      selectBtn.type = 'button';
      selectBtn.className = 'order-select-area';
      const grip = makeEl('span', 'drag-grip');
      grip.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="9" cy="6" r="1.2"/><circle cx="15" cy="6" r="1.2"/><circle cx="9" cy="12" r="1.2"/><circle cx="15" cy="12" r="1.2"/><circle cx="9" cy="18" r="1.2"/><circle cx="15" cy="18" r="1.2"/></svg>';
      selectBtn.append(grip);
      selectBtn.append(makeEl('span', 'slot-num', String(idx + 1)));
      selectBtn.append(makeEl('span', 'order-name', card.playerName));
      if (card.slotTag) selectBtn.append(makeEl('span', 'order-tag', card.slotTag));

      selectBtn.addEventListener('click', () => {
        if (!selectedSwapCardId) {
          selectedSwapCardId = card.cardId;
          playTick();
          renderOrderList();
        } else if (selectedSwapCardId === card.cardId) {
          selectedSwapCardId = null;
          renderOrderList();
        } else {
          const prevIdx = orderCards.findIndex(c => c.cardId === selectedSwapCardId);
          selectedSwapCardId = null;
          swapOrderIndices(prevIdx, idx);
        }
      });

      const moves = makeEl('div', 'order-move-btns');
      const upBtn = document.createElement('button');
      upBtn.type = 'button';
      upBtn.className = 'move-btn';
      upBtn.disabled = idx === 0;
      upBtn.setAttribute('aria-label', formatText(t.moveUpAria, { name: displayName }));
      upBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m18 15-6-6-6 6"/></svg>';
      upBtn.addEventListener('click', () => {
        selectedSwapCardId = null;
        swapOrderIndices(idx, idx - 1);
      });

      const downBtn = document.createElement('button');
      downBtn.type = 'button';
      downBtn.className = 'move-btn';
      downBtn.disabled = idx === orderCards.length - 1;
      downBtn.setAttribute('aria-label', formatText(t.moveDownAria, { name: displayName }));
      downBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
      downBtn.addEventListener('click', () => {
        selectedSwapCardId = null;
        swapOrderIndices(idx, idx + 1);
      });

      moves.append(upBtn, downBtn);
      li.append(selectBtn, moves);
      list.append(li);
    });
  }

  // ---------- Reveal ----------
  function renderReveal() {
    const t = ui();
    const lang = getUiLang(currentSystemLang());
    const total = orderCards.length;
    el('revealHeading').textContent = activeTopic ? activeTopic.prompt : '—';
    el('revealLowLabel').textContent = activeTopic ? activeTopic.low : '—';
    el('revealHighLabel').textContent = activeTopic ? activeTopic.high : '—';
    el('revealProgress').textContent = formatText(t.revealProgress, { done: revealedCount, total });
    el('revealProgressBar').style.width = total ? Math.round((revealedCount / total) * 100) + '%' : '0%';

    const revealedVals = orderCards.slice(0, revealedCount).map(c => c.value);
    const evalNow = evaluateRevealSequence(revealedVals);
    const breakIndexSet = new Set(evalNow.breaks.map(b => b.index));
    const breakByIndex = new Map(evalNow.breaks.map(b => [b.index, b]));

    const list = el('revealList');
    list.replaceChildren();

    orderCards.forEach((card, idx) => {
      const isRevealed = idx < revealedCount;
      const isNext = idx === revealedCount;
      const isBustPoint = breakIndexSet.has(idx);

      if (isRevealed && isBustPoint) {
        const b = breakByIndex.get(idx);
        const div = makeEl('li', 'bust-divider');
        div.textContent = t.bustBanner + ' · ' + formatText(t.bustDivider, {
          prev: b.prev, curr: b.curr, diff: b.diff
        });
        list.append(div);
      }

      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'reveal-card-btn ' + (isRevealed ? 'revealed' + (isBustPoint ? ' is-bust' : '') : isNext ? 'next-up' : 'locked');
      btn.disabled = !isNext;

      btn.append(makeEl('span', 'slot-num', String(idx + 1)));

      const info = makeEl('span', 'reveal-info');
      const pRow = makeEl('span', 'reveal-player-row');
      pRow.append(makeEl('span', 'reveal-player-name', card.playerName));
      if (card.slotTag) pRow.append(makeEl('span', 'order-tag', card.slotTag));
      info.append(pRow);

      if (isRevealed) {
        const gauge = makeEl('span', 'mini-gauge');
        const bar = makeEl('span', 'mini-gauge-bar');
        bar.style.width = card.value + '%';
        gauge.append(bar);
        info.append(gauge);
      } else {
        info.append(makeEl('span', 'reveal-hint', isNext ? t.tapToReveal : t.waitingReveal));
      }

      btn.append(info);
      btn.append(makeEl('span', 'reveal-num', isRevealed ? String(card.value) : '—'));

      if (isNext) {
        btn.addEventListener('click', () => revealNextCard());
      }
      li.append(btn);
      list.append(li);
    });

    const finished = revealedCount >= total && total > 0;
    el('revealControls').hidden = finished;
    el('btnBackToOrder').hidden = revealedCount > 0;
    el('resultControls').hidden = !finished;
    el('resultBanner').hidden = !finished;
    el('idealPanel').hidden = !finished;

    if (!finished && total > 0) {
      const nextCard = orderCards[revealedCount];
      const nextLabel = nextCard.playerName + (nextCard.slotTag ? ' · ' + nextCard.slotTag : '');
      el('btnRevealNext').textContent = formatText(t.revealNextBtn, { name: nextLabel });
    }

    if (finished) {
      const banner = el('resultBanner');
      banner.classList.toggle('bust', !evalNow.perfect);
      el('resultTitle').textContent = evalNow.perfect
        ? t.resultPerfectTitle
        : formatText(t.resultBustTitle, { busts: evalNow.breakCount });
      el('resultSub').textContent = evalNow.perfect
        ? formatText(t.resultPerfectSub, { total })
        : formatText(t.resultBustSub, { streak: evalNow.maxStreak });
      el('statCards').textContent = String(total);
      el('statBusts').textContent = String(evalNow.breakCount);
      el('statStreak').textContent = String(evalNow.maxStreak);
      el('statPack').textContent = activeTopic?.pack === 'custom'
        ? t.customPackName
        : getPackLabel(activeTopic?.pack || config.packId, lang);

      const ideal = el('idealList');
      ideal.replaceChildren();
      [...orderCards].sort((a, b) => a.value - b.value).forEach((card, i) => {
        const row = makeEl('li', 'ideal-row');
        row.append(makeEl('span', 'slot-num', String(i + 1)));
        row.append(makeEl('span', 'ideal-num', String(card.value)));
        const label = card.playerName + (card.slotTag ? ' · ' + card.slotTag : '');
        row.append(makeEl('span', 'ideal-name', label));
        ideal.append(row);
      });
    }
  }

  function revealNextCard() {
    if (revealedCount >= orderCards.length) return;
    const prev = revealedCount > 0 ? orderCards[revealedCount - 1].value : null;
    const curr = orderCards[revealedCount].value;
    revealedCount++;
    if (prev !== null && curr < prev) {
      playBust();
    } else {
      playFlipByValue(curr);
    }
    const finished = revealedCount >= orderCards.length;
    if (finished) {
      const evalAll = evaluateRevealSequence(orderCards.map(c => c.value));
      if (evalAll.perfect) setTimeout(playVictoryChoir, 180);
    }
    renderReveal();
  }

  function revealAllCards() {
    if (revealedCount >= orderCards.length) return;
    revealedCount = orderCards.length;
    const evalAll = evaluateRevealSequence(orderCards.map(c => c.value));
    if (evalAll.perfect) playVictoryChoir();
    else playBust();
    renderReveal();
  }

  // ---------- Private re-peek dialog ----------
  function renderRepeekDialog() {
    const chips = el('repeekPlayerChips');
    chips.replaceChildren();
    players.forEach((p, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'repeek-chip' + (idx === repeekPlayerIdx ? ' active' : '');
      btn.textContent = p.name;
      btn.addEventListener('click', () => {
        hideAllSecretsNow();
        repeekPlayerIdx = idx;
        renderRepeekDialog();
      });
      chips.append(btn);
    });
    const active = players[repeekPlayerIdx] || players[0];
    if (active) buildSecretTiles(el('repeekNumbersContainer'), active.cards);
  }

  // ---------- Share & PNG result poster ----------
  function buildSummaryText() {
    const t = ui();
    const evalAll = evaluateRevealSequence(orderCards.map(c => c.value));
    const status = evalAll.perfect
      ? t.posterPerfect
      : formatText(t.posterBusted, { n: evalAll.breakCount });
    const lines = [
      `${t.appName} — ${status}`,
      activeTopic ? `${activeTopic.prompt} (1: ${activeTopic.low} / 100: ${activeTopic.high})` : '',
      orderCards.map(c => `${c.playerName}${c.slotTag ? '·' + c.slotTag : ''} ${c.value}`).join(' → '),
      'https://peterkuo.github.io/secret-scale/'
    ].filter(Boolean);
    return lines.join('\n');
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        showToast(ui().copiedToast);
        return true;
      }
    } catch {}
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.append(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      showToast(ok ? ui().copiedToast : ui().copyFailedToast);
      return ok;
    } catch {
      showToast(ui().copyFailedToast);
      return false;
    }
  }

  async function shareApp() {
    const url = 'https://peterkuo.github.io/secret-scale/';
    const text = ui().shareTextApp;
    if (navigator.share) {
      try {
        await navigator.share({ title: ui().appName, text, url });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }
    await copyText(`${text}\n${url}`);
  }

  function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 2) {
    const raw = String(text || '').trim();
    if (!raw) return y + lineHeight;
    // Tokenize into Latin words/spaces and individual CJK characters so English words don't split mid-word
    const tokens = raw.match(/[A-Za-z0-9'’-]+|\s+|./gu) || [];
    let line = '';
    let lines = 0;
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      const test = line + token;
      if (ctx.measureText(test).width > maxWidth && line.trim()) {
        lines++;
        if (lines >= maxLines) {
          let clipped = line.trimEnd();
          while (clipped.length > 1 && ctx.measureText(clipped + '…').width > maxWidth) {
            clipped = clipped.slice(0, -1);
          }
          ctx.fillText(clipped + '…', x, y, maxWidth);
          return y + lineHeight;
        }
        ctx.fillText(line.trimEnd(), x, y, maxWidth);
        y += lineHeight;
        line = token.trimStart();
      } else {
        line = test;
      }
    }
    if (line.trim()) ctx.fillText(line.trimEnd(), x, y, maxWidth);
    return y + lineHeight;
  }

  function drawResultPoster() {
    const canvas = el('posterCanvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const t = ui();
    const evalAll = evaluateRevealSequence(orderCards.map(c => c.value));
    const W = canvas.width;
    const H = canvas.height;
    const bg = '#f3efe6';
    const card = '#fffdf8';
    const ink = '#1d2220';
    const soft = '#535b57';
    const accent = '#1f5b4c';
    const amber = '#a85e12';
    const danger = '#b42d2d';
    const tone = evalAll.perfect ? accent : danger;

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Outer frame
    ctx.strokeStyle = '#bdb5a4';
    ctx.lineWidth = 4;
    ctx.strokeRect(32, 32, W - 64, H - 64);

    // Top ruler ticks
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(72, 108);
    ctx.lineTo(W - 72, 108);
    ctx.stroke();
    for (let i = 0; i <= 20; i++) {
      const x = 72 + (i / 20) * (W - 144);
      const h = i % 5 === 0 ? 22 : 10;
      ctx.beginPath();
      ctx.moveTo(x, 108 - h);
      ctx.lineTo(x, 108);
      ctx.stroke();
    }

    // Header
    ctx.fillStyle = ink;
    ctx.font = '700 42px system-ui, "Noto Sans TC", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(t.appName, 72, 174, 480);
    ctx.fillStyle = soft;
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(RELEASE + ' · Beta · TaiOne', W - 72, 172, 260);

    // Status pill
    ctx.fillStyle = tone;
    ctx.fillRect(72, 206, W - 144, 92);
    ctx.fillStyle = '#fffdf8';
    ctx.textAlign = 'center';
    ctx.font = '800 44px system-ui, "Noto Sans TC", sans-serif';
    const statusText = evalAll.perfect
      ? t.posterPerfect
      : formatText(t.posterBusted, { n: evalAll.breakCount });
    ctx.fillText(statusText, W / 2, 268, W - 180);

    // Topic card
    ctx.fillStyle = card;
    ctx.fillRect(72, 326, W - 144, 152);
    ctx.strokeStyle = '#d4cec0';
    ctx.lineWidth = 2;
    ctx.strokeRect(72, 326, W - 144, 152);

    ctx.fillStyle = ink;
    ctx.textAlign = 'left';
    ctx.font = '700 32px system-ui, "Noto Sans TC", sans-serif';
    wrapCanvasText(ctx, activeTopic?.prompt || '', 100, 380, W - 200, 42, 2);
    const endMaxW = Math.floor((W - 220) / 2);
    ctx.font = '600 22px system-ui, "Noto Sans TC", sans-serif';
    ctx.fillStyle = accent;
    ctx.fillText('1: ' + (activeTopic?.low || ''), 100, 456, endMaxW);
    ctx.fillStyle = amber;
    ctx.textAlign = 'right';
    ctx.fillText('100: ' + (activeTopic?.high || ''), W - 100, 456, endMaxW);

    // Ordered cards list (single column up to 10 cards, two columns for 11–20 cards to keep ≥20px readable font)
    const breakSet = new Set(evalAll.breaks.map(b => b.index));
    const total = orderCards.length;
    const twoCol = total > 10;
    const availH = 560;
    const listTop = 508;

    if (!twoCol) {
      const rowH = Math.min(62, Math.max(50, Math.floor(availH / Math.max(1, total))));
      const nameSize = Math.max(20, Math.min(24, rowH - 22));
      const numSize = Math.max(26, Math.min(30, rowH - 18));
      orderCards.forEach((item, idx) => {
        const y = listTop + idx * rowH;
        const bust = breakSet.has(idx);
        ctx.fillStyle = bust ? '#faeaea' : card;
        ctx.fillRect(72, y, W - 144, rowH - 6);
        ctx.strokeStyle = bust ? danger : '#d4cec0';
        ctx.lineWidth = bust ? 3 : 1.5;
        ctx.strokeRect(72, y, W - 144, rowH - 6);

        ctx.fillStyle = soft;
        ctx.textAlign = 'left';
        ctx.font = `700 ${nameSize}px system-ui, sans-serif`;
        ctx.fillText(String(idx + 1), 94, y + rowH * 0.62, 40);

        ctx.fillStyle = ink;
        const pName = item.playerName + (item.slotTag ? ' · ' + item.slotTag : '');
        ctx.fillText(pName, 146, y + rowH * 0.62, 268);

        const bx = 430;
        const bw = 270;
        ctx.fillStyle = '#eae4d7';
        ctx.fillRect(bx, y + rowH * 0.36, bw, 12);
        ctx.fillStyle = bust ? danger : accent;
        ctx.fillRect(bx, y + rowH * 0.36, Math.max(6, (item.value / 100) * bw), 12);

        ctx.fillStyle = bust ? danger : accent;
        ctx.textAlign = 'right';
        ctx.font = `800 ${numSize}px system-ui, sans-serif`;
        ctx.fillText(String(item.value), W - 96, y + rowH * 0.66, 80);
      });
    } else {
      const rowsPerCol = Math.ceil(total / 2);
      const colGap = 16;
      const colW = Math.floor((W - 144 - colGap) / 2);
      const rowH = Math.min(56, Math.max(48, Math.floor(availH / rowsPerCol)));
      const nameSize = 20;
      const numSize = 24;
      orderCards.forEach((item, idx) => {
        const col = idx < rowsPerCol ? 0 : 1;
        const row = col === 0 ? idx : idx - rowsPerCol;
        const x = 72 + col * (colW + colGap);
        const y = listTop + row * rowH;
        const bust = breakSet.has(idx);

        ctx.fillStyle = bust ? '#faeaea' : card;
        ctx.fillRect(x, y, colW, rowH - 6);
        ctx.strokeStyle = bust ? danger : '#d4cec0';
        ctx.lineWidth = bust ? 3 : 1.5;
        ctx.strokeRect(x, y, colW, rowH - 6);

        ctx.fillStyle = soft;
        ctx.textAlign = 'left';
        ctx.font = '700 18px system-ui, sans-serif';
        ctx.fillText(String(idx + 1), x + 12, y + rowH * 0.62, 28);

        ctx.fillStyle = ink;
        ctx.font = `700 ${nameSize}px system-ui, "Noto Sans TC", sans-serif`;
        const pName = item.playerName + (item.slotTag ? ' · ' + item.slotTag : '');
        ctx.fillText(pName, x + 46, y + rowH * 0.62, 162);

        const bx = x + 216;
        const bw = 82;
        ctx.fillStyle = '#eae4d7';
        ctx.fillRect(bx, y + rowH * 0.38, bw, 10);
        ctx.fillStyle = bust ? danger : accent;
        ctx.fillRect(bx, y + rowH * 0.38, Math.max(5, (item.value / 100) * bw), 10);

        ctx.fillStyle = bust ? danger : accent;
        ctx.textAlign = 'right';
        ctx.font = `800 ${numSize}px system-ui, sans-serif`;
        ctx.fillText(String(item.value), x + colW - 14, y + rowH * 0.65, 52);
      });
    }

    // Footer
    ctx.fillStyle = soft;
    ctx.textAlign = 'center';
    ctx.font = '600 21px system-ui, "Noto Sans TC", sans-serif';
    ctx.fillText(t.posterSub, W / 2, H - 96, W - 144);
    ctx.font = '500 20px system-ui, sans-serif';
    ctx.fillText('peterkuo.github.io/secret-scale/', W / 2, H - 64, W - 144);
  }

  // ---------- Full translation refresh ----------
  function translate() {
    const code = currentSystemLang();
    const s = sys();
    const t = ui();
    document.documentElement.lang = code;
    document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
    document.title = t.appName;
    el('appTitle').textContent = t.appName;
    el('version').textContent = RELEASE;

    const langSelect = el('language');
    langSelect.options[0].textContent = s.auto;
    langSelect.value = choice || 'auto';
    langSelect.setAttribute('aria-label', s.language);
    el('help').setAttribute('aria-label', s.help);
    el('close').setAttribute('aria-label', s.close);
    el('btnCloseRepeek').setAttribute('aria-label', s.close);
    el('btnClosePoster').setAttribute('aria-label', s.close);
    el('btnRestartTop').setAttribute('aria-label', t.restartTop);
    el('customInput').placeholder = t.customPlaceholder;

    for (const node of document.querySelectorAll('[data-text]')) {
      const key = node.dataset.text;
      if (s[key]) node.textContent = s[key];
    }
    for (const node of document.querySelectorAll('[data-ui]')) {
      const key = node.dataset.ui;
      if (t[key]) node.textContent = t[key];
    }

    updateSoundButton();
    renderSetup();
    if (phase === 'deal') renderDeal();
    if (phase === 'discuss') {
      renderDiscussTopic();
      renderOrderList();
    }
    if (phase === 'reveal') renderReveal();

    const parsedCustom = parseCustomTopics(customRaw, getUiLang(code));
    el('customStatus').textContent = formatText(t.customStatusCount, { n: parsedCustom.length });
  }

  // ---------- Wire up events ----------
  const language = el('language');
  language.add(new Option('', 'auto'));
  for (const [code, text] of Object.entries(messages)) language.add(new Option(text.name, code));
  language.addEventListener('change', () => {
    choice = matchLanguage(language.value);
    try {
      if (choice) localStorage.setItem(KEY_LANG, choice);
      else localStorage.removeItem(KEY_LANG);
    } catch {}
    if (location.protocol !== 'file:') {
      const url = new URL(location.href);
      url.searchParams.delete('lang');
      history.replaceState(null, '', url);
    }
    // Keep current players' resolved names aligned if custom name blank
    players.forEach(p => { p.name = getPlayerName(p.index); });
    orderCards.forEach(c => { c.playerName = getPlayerName(c.playerIndex); });
    translate();
  });
  window.addEventListener('languagechange', () => { if (!choice) translate(); });

  el('btnSound').addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    saveSound();
    updateSoundButton();
    if (soundEnabled) playTick();
  });

  let confirmResolve = null;
  function askConfirm(message) {
    const dlg = el('confirmDialog');
    if (!dlg || typeof dlg.showModal !== 'function') return Promise.resolve(false);
    if (confirmResolve) {
      const prev = confirmResolve;
      confirmResolve = null;
      prev(false);
    }
    el('confirmMessage').textContent = String(message || '');
    return new Promise(resolve => {
      confirmResolve = resolve;
      dlg.onclose = () => {
        const done = confirmResolve;
        confirmResolve = null;
        if (done) done(dlg.returnValue === 'ok');
      };
      dlg.returnValue = 'cancel';
      dlg.showModal();
      el('btnConfirmCancel')?.focus();
    });
  }
  el('btnConfirmCancel').addEventListener('click', () => el('confirmDialog').close('cancel'));
  el('btnConfirmOk').addEventListener('click', () => el('confirmDialog').close('ok'));
  el('btnCloseConfirm').addEventListener('click', () => el('confirmDialog').close('cancel'));
  el('confirmDialog').addEventListener('click', ev => {
    if (ev.target === el('confirmDialog')) el('confirmDialog').close('cancel');
  });

  el('btnRestartTop').addEventListener('click', async () => {
    hideAllSecretsNow();
    if (phase !== 'setup' && !(await askConfirm(ui().confirmRestart))) return;
    showScreen('setup');
    renderSetup();
  });

  el('help').addEventListener('click', () => {
    hideAllSecretsNow();
    el('customInput').value = customRaw;
    const count = parseCustomTopics(customRaw, getUiLang(currentSystemLang())).length;
    el('customStatus').textContent = formatText(ui().customStatusCount, { n: count });
    el('helpDialog').showModal();
  });

  el('btnPlayersMinus').addEventListener('click', () => {
    if (config.playerCount <= DEFAULT_MIN_PLAYERS) return;
    config.playerCount--;
    saveConfig();
    playTick();
    renderSetup();
  });
  el('btnPlayersPlus').addEventListener('click', () => {
    if (config.playerCount >= DEFAULT_MAX_PLAYERS) return;
    config.playerCount++;
    saveConfig();
    playTick();
    renderSetup();
  });
  el('btnDiffStandard').addEventListener('click', () => {
    config.cardsPerPlayer = 1;
    saveConfig();
    playTick();
    renderSetup();
  });
  el('btnDiffDouble').addEventListener('click', () => {
    config.cardsPerPlayer = 2;
    saveConfig();
    playTick();
    renderSetup();
  });

  el('btnToggleNames').addEventListener('click', () => {
    namesExpanded = !namesExpanded;
    playTick();
    el('btnToggleNames').setAttribute('aria-expanded', String(namesExpanded));
    el('playerNamesGrid').hidden = !namesExpanded;
  });

  el('btnStartDeal').addEventListener('click', startNewRound);
  el('btnHelpShare').addEventListener('click', shareApp);

  bindHoldToPeek('btnHoldPeek', 'peekCover', 'peekSecret', () => {
    if (!peekedCurrent) {
      peekedCurrent = true;
      el('btnDealNext').disabled = false;
      el('peekStateNote').textContent = ui().peekedOnce;
      el('dealProgressBar').style.width = Math.round(((dealIndex + 1) / players.length) * 100) + '%';
    }
  });

  el('btnDealNext').addEventListener('click', () => {
    if (!peekedCurrent) return;
    hideAllSecretsNow();
    if (dealIndex < players.length - 1) {
      dealIndex++;
      peekedCurrent = false;
      playTick();
      renderDeal();
    } else {
      renderDiscussTopic();
      renderOrderList();
      showScreen('discuss');
      playDeal();
    }
  });

  el('btnDealReset').addEventListener('click', async () => {
    hideAllSecretsNow();
    if (await askConfirm(ui().confirmRestart)) {
      showScreen('setup');
      renderSetup();
    }
  });

  el('btnRerollTopic').addEventListener('click', () => {
    activeTopic = pickNextTopic();
    playTick();
    renderDiscussTopic();
    showToast(ui().roundSwapped);
  });

  el('btnOpenRepeek').addEventListener('click', () => {
    hideAllSecretsNow();
    repeekPlayerIdx = 0;
    renderRepeekDialog();
    el('repeekDialog').showModal();
  });

  bindHoldToPeek('btnRepeekHold', 'repeekCover', 'repeekSecret');

  el('btnRepeekDone').addEventListener('click', () => {
    hideAllSecretsNow();
    el('repeekDialog').close();
  });
  el('repeekDialog').addEventListener('close', hideAllSecretsNow);

  el('btnGoReveal').addEventListener('click', () => {
    selectedSwapCardId = null;
    revealedCount = 0;
    playTick();
    renderReveal();
    showScreen('reveal');
  });

  el('btnBackToOrder').addEventListener('click', () => {
    if (revealedCount > 0) return;
    playTick();
    renderDiscussTopic();
    renderOrderList();
    showScreen('discuss');
  });

  el('btnRevealNext').addEventListener('click', revealNextCard);
  el('btnRevealAll').addEventListener('click', revealAllCards);
  el('btnNextRound').addEventListener('click', startNewRound);
  el('btnResultBack').addEventListener('click', () => {
    showScreen('setup');
    renderSetup();
  });

  el('btnOpenPoster').addEventListener('click', () => {
    drawResultPoster();
    el('posterDialog').showModal();
  });

  function downloadPosterFallback(canvas) {
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.download = `secret-scale-${RELEASE}.png`;
    a.setAttribute('href', url);
    document.body.append(a);
    a.click();
    a.remove();
    showToast(ui().posterDownloaded);
  }

  el('btnDownloadPoster').addEventListener('click', async () => {
    drawResultPoster();
    const canvas = el('posterCanvas');
    if (navigator.share && navigator.canShare && typeof canvas.toBlob === 'function') {
      try {
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
        if (blob) {
          const file = new File([blob], `secret-scale-${RELEASE}.png`, { type: 'image/png' });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({ files: [file], title: ui().appName, text: buildSummaryText() });
            showToast(ui().posterSharedToast);
            return;
          }
        }
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }
    downloadPosterFallback(canvas);
  });
  el('btnCopySummary').addEventListener('click', () => copyText(buildSummaryText()));

  el('btnSaveCustom').addEventListener('click', () => {
    const raw = el('customInput').value;
    const parsed = parseCustomTopics(raw, getUiLang(currentSystemLang()));
    if (!parsed.length) {
      showToast(ui().customEmptyToast);
      return;
    }
    customRaw = raw;
    saveCustom();
    config.packId = 'custom';
    saveConfig();
    el('customStatus').textContent = formatText(ui().customStatusCount, { n: parsed.length });
    renderSetup();
    showToast(formatText(ui().customSavedToast, { n: parsed.length }));
  });

  el('btnClearCustom').addEventListener('click', async () => {
    if (!customRaw.trim() && !el('customInput').value.trim()) {
      showToast(ui().customEmptyToast);
      return;
    }
    if (!(await askConfirm(ui().confirmClearCustom))) return;
    customRaw = '';
    el('customInput').value = '';
    saveCustom();
    if (config.packId === 'custom') {
      config.packId = 'mix';
      saveConfig();
    }
    el('customStatus').textContent = formatText(ui().customStatusCount, { n: 0 });
    renderSetup();
    showToast(ui().customClearedToast);
  });

  el('btnResetAll').addEventListener('click', async () => {
    if (!(await askConfirm(ui().confirmResetAll))) return;
    config = { playerCount: 4, cardsPerPlayer: 1, packId: 'mix', customNames: defaultNames() };
    customRaw = '';
    el('customInput').value = '';
    saveConfig();
    saveCustom();
    showScreen('setup');
    translate();
    el('helpDialog').close();
  });

  translate();
}

if (typeof module !== 'undefined') {
  module.exports = { dealUniqueNumbers, evaluateRevealSequence, formatText };
}
