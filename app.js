(() => {
  const DATA = window.JEOPARDY_DATA;
  const STORAGE_KEY = 'jule-jeopardy-2-state-v1';

  const els = {
    snowLayer: document.getElementById('snow-layer'),
    board: document.getElementById('jeopardy-board'),
    scoreboard: document.getElementById('scoreboard'),
    progressText: document.getElementById('progress-text'),
    progressFill: document.getElementById('progress-fill'),
    btnAddTeam: document.getElementById('btn-add-team'),
    btnFinal: document.getElementById('btn-final'),
    btnSound: document.getElementById('btn-sound'),
    btnSnow: document.getElementById('btn-snow'),
    btnReset: document.getElementById('btn-reset'),
    clueModal: document.getElementById('clue-modal'),
    clueDialog: document.getElementById('clue-dialog'),
    clueCategory: document.getElementById('clue-category'),
    cluePoints: document.getElementById('clue-points'),
    clueTimerBtn: document.getElementById('clue-timer-btn'),
    clueStage: document.getElementById('clue-stage'),
    scoringPanel: document.getElementById('scoring-panel'),
    scoringTeams: document.getElementById('scoring-teams'),
    btnRevealAnswer: document.getElementById('btn-reveal-answer'),
    btnToggleUsed: document.getElementById('btn-toggle-used'),
    btnCloseClue: document.getElementById('btn-close-clue'),
    finalModal: document.getElementById('final-modal'),
    finalCategory: document.getElementById('final-category'),
    finalStage: document.getElementById('final-stage'),
    finalPrimaryBtn: document.getElementById('final-primary-btn'),
    finalCloseBtn: document.getElementById('final-close-btn'),
    resetModal: document.getElementById('reset-modal'),
    btnCancelReset: document.getElementById('btn-cancel-reset'),
    btnConfirmReset: document.getElementById('btn-confirm-reset'),
  };

  let audioCtx = null;
  let timerInterval = null;
  let timerSeconds = 20;
  let timerRunning = false;

  let activeClue = null; // { catIdx, clueIdx, value, wager, ddConfirmed, answerShown }
  let finalState = null; // { step: 'wager' | 'clue' | 'answer' | 'done', wagers: {}, results: {} }
  let resetModalOpen = false;

  function totalCluesCount() {
    return DATA.categories.reduce((sum, cat) => sum + cat.clues.length, 0);
  }

  function pickDailyDoubles() {
    const candidates = [];
    DATA.categories.forEach((cat, catIdx) => {
      cat.clues.forEach((clue, clueIdx) => {
        if (clueIdx >= 1) candidates.push(`${catIdx}-${clueIdx}`);
      });
    });
    const picked = [];
    while (picked.length < 2 && candidates.length > 0) {
      const idx = Math.floor(Math.random() * candidates.length);
      picked.push(candidates.splice(idx, 1)[0]);
    }
    return picked;
  }

  function defaultState() {
    return {
      teams: DATA.defaultTeams.map((t) => ({ ...t })),
      used: {},
      clueOutcomes: {},
      dailyDoubles: pickDailyDoubles(),
      soundEnabled: true,
      snowEnabled: true,
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed.teams) || parsed.teams.length === 0) return defaultState();
      return {
        ...defaultState(),
        ...parsed,
        clueOutcomes: parsed.clueOutcomes && typeof parsed.clueOutcomes === 'object' ? parsed.clueOutcomes : {},
      };
    } catch {
      return defaultState();
    }
  }

  let state = loadState();

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }

  // Subtle Web Audio chimes
  function playTone(type) {
    if (!state.soundEnabled) return;
    try {
      if (!audioCtx) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return;
        audioCtx = new AudioContextClass();
      }
      if (audioCtx.state === 'suspended') {
        audioCtx.resume();
      }
      const now = audioCtx.currentTime;

      const beep = (freq, start, dur, vol = 0.08, wave = 'sine') => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = wave;
        osc.frequency.setValueAtTime(freq, now + start);
        gain.gain.setValueAtTime(0.001, now + start);
        gain.gain.exponentialRampToValueAtTime(vol, now + start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + start);
        osc.stop(now + start + dur + 0.02);
      };

      if (type === 'open') {
        beep(523.25, 0, 0.14, 0.06);
        beep(659.25, 0.07, 0.18, 0.06);
      } else if (type === 'dd') {
        beep(392, 0, 0.14, 0.08, 'triangle');
        beep(523.25, 0.1, 0.14, 0.08, 'triangle');
        beep(659.25, 0.2, 0.16, 0.09, 'triangle');
        beep(783.99, 0.3, 0.32, 0.09, 'triangle');
      } else if (type === 'correct') {
        beep(587.33, 0, 0.12, 0.07);
        beep(880, 0.09, 0.24, 0.08);
      } else if (type === 'wrong') {
        beep(220, 0, 0.18, 0.07, 'triangle');
        beep(185, 0.14, 0.28, 0.07, 'triangle');
      } else if (type === 'tick') {
        beep(880, 0, 0.05, 0.03);
      }
    } catch {
      // Ignore audio errors
    }
  }

  function renderSnow() {
    els.snowLayer.innerHTML = '';
    if (!state.snowEnabled) return;
    const count = 28;
    for (let i = 0; i < count; i += 1) {
      const flake = document.createElement('span');
      flake.className = 'snowflake';
      const size = 2 + Math.random() * 4;
      flake.style.width = `${size}px`;
      flake.style.height = `${size}px`;
      flake.style.left = `${Math.random() * 100}%`;
      flake.style.opacity = `${0.25 + Math.random() * 0.45}`;
      flake.style.setProperty('--drift', `${(Math.random() - 0.5) * 80}px`);
      flake.style.animationDuration = `${10 + Math.random() * 14}s`;
      flake.style.animationDelay = `${-Math.random() * 20}s`;
      els.snowLayer.appendChild(flake);
    }
  }

  function formatPoints(value) {
    return `${value.toLocaleString('da-DK')} kr.`;
  }

  function updateToolbarToggles() {
    els.btnSound.setAttribute('aria-pressed', String(state.soundEnabled));
    els.btnSound.textContent = state.soundEnabled ? 'Lyd: Til' : 'Lyd: Fra';
    els.btnSnow.setAttribute('aria-pressed', String(state.snowEnabled));
    els.btnSnow.textContent = state.snowEnabled ? 'Sne: Til' : 'Sne: Fra';
  }

  function renderProgress() {
    const total = totalCluesCount();
    const usedCount = Object.values(state.used).filter(Boolean).length;
    els.progressText.textContent = `${usedCount} af ${total} spørgsmål spillet`;
    els.progressFill.style.width = `${total > 0 ? Math.round((usedCount / total) * 100) : 0}%`;
  }

  function renderBoard() {
    els.board.innerHTML = '';
    // Category headers
    DATA.categories.forEach((cat) => {
      const header = document.createElement('div');
      header.className = 'category-header';
      header.textContent = cat.name;
      els.board.appendChild(header);
    });

    // Clue rows
    DATA.pointValues.forEach((value, clueIdx) => {
      DATA.categories.forEach((cat, catIdx) => {
        const key = `${catIdx}-${clueIdx}`;
        const isUsed = Boolean(state.used[key]);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `clue-tile${isUsed ? ' is-used' : ''}`;
        btn.id = `tile-${key}`;
        btn.setAttribute(
          'aria-label',
          `${cat.name}, ${value} kroner${isUsed ? ' (spillet)' : ''}`
        );

        if (isUsed) {
          btn.innerHTML = `<span class="tile-label"><span>✓</span><span>Spillet</span></span>`;
        } else {
          btn.textContent = value;
        }

        btn.addEventListener('click', () => openClue(catIdx, clueIdx));
        els.board.appendChild(btn);
      });
    });

    renderProgress();
  }

  function renderScoreboard() {
    els.scoreboard.innerHTML = '';
    const maxScore = Math.max(...state.teams.map((t) => t.score));
    const hasPositiveLeader = maxScore > 0;

    state.teams.forEach((team) => {
      const isLeader = hasPositiveLeader && team.score === maxScore;
      const card = document.createElement('div');
      card.className = `team-card${isLeader ? ' is-leader' : ''}`;
      card.id = `card-${team.id}`;

      const meta = document.createElement('div');
      meta.className = 'team-meta';

      const nameRow = document.createElement('div');
      nameRow.className = 'team-name-row';

      const nameInput = document.createElement('input');
      nameInput.type = 'text';
      nameInput.className = 'team-name-input';
      nameInput.value = team.name;
      nameInput.setAttribute('aria-label', `Navn for ${team.name}`);
      nameInput.addEventListener('change', () => {
        const trimmed = nameInput.value.trim();
        team.name = trimmed || team.name;
        nameInput.value = team.name;
        saveState();
        if (activeClue) renderClueScoring();
      });
      nameRow.appendChild(nameInput);

      const scoreEl = document.createElement('div');
      scoreEl.className = `team-score${team.score < 0 ? ' is-negative' : ''}`;
      scoreEl.textContent = formatPoints(team.score);

      if (isLeader) {
        const badge = document.createElement('span');
        badge.className = 'leader-badge';
        badge.textContent = '★ Fører';
        meta.appendChild(badge);
      }
      meta.appendChild(nameRow);
      meta.appendChild(scoreEl);

      const controls = document.createElement('div');
      controls.className = 'team-controls';

      const adjust = document.createElement('div');
      adjust.className = 'team-adjust';

      const minusBtn = document.createElement('button');
      minusBtn.type = 'button';
      minusBtn.className = 'icon-btn';
      minusBtn.textContent = '−';
      minusBtn.title = 'Træk 100 fra';
      minusBtn.setAttribute('aria-label', `Træk 100 fra ${team.name}`);
      minusBtn.addEventListener('click', () => adjustTeamScore(team.id, -100));

      const plusBtn = document.createElement('button');
      plusBtn.type = 'button';
      plusBtn.className = 'icon-btn';
      plusBtn.textContent = '+';
      plusBtn.title = 'Læg 100 til';
      plusBtn.setAttribute('aria-label', `Læg 100 til ${team.name}`);
      plusBtn.addEventListener('click', () => adjustTeamScore(team.id, 100));

      adjust.appendChild(minusBtn);
      adjust.appendChild(plusBtn);
      controls.appendChild(adjust);

      if (state.teams.length > 1) {
        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'team-remove';
        removeBtn.textContent = 'Fjern';
        removeBtn.addEventListener('click', () => removeTeam(team.id));
        controls.appendChild(removeBtn);
      }

      card.appendChild(meta);
      card.appendChild(controls);
      els.scoreboard.appendChild(card);
    });
  }

  function adjustTeamScore(teamId, delta) {
    const team = state.teams.find((t) => t.id === teamId);
    if (!team) return;
    team.score += delta;
    saveState();
    renderScoreboard();
  }

  function addTeam() {
    if (state.teams.length >= 6) {
      alert('Du kan have op til 6 hold på én gang.');
      return;
    }
    const nextNum = state.teams.length + 1;
    state.teams.push({
      id: `team-${Date.now()}`,
      name: `Hold ${nextNum}`,
      score: 0,
    });
    saveState();
    renderScoreboard();
  }

  function removeTeam(teamId) {
    if (state.teams.length <= 1) return;
    state.teams = state.teams.filter((t) => t.id !== teamId);
    saveState();
    renderScoreboard();
  }

  // Timer helpers
  function stopTimer() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
    timerRunning = false;
  }

  function resetTimer(seconds = 20) {
    stopTimer();
    timerSeconds = seconds;
    updateTimerUI();
  }

  function updateTimerUI() {
    els.clueTimerBtn.textContent = timerRunning ? `⏸ ${timerSeconds} s` : `⏱ ${timerSeconds} s`;
    els.clueTimerBtn.classList.toggle('is-warning', timerSeconds <= 5);
  }

  function toggleTimer() {
    if (timerRunning) {
      stopTimer();
      updateTimerUI();
      return;
    }
    if (timerSeconds <= 0) timerSeconds = 20;
    timerRunning = true;
    updateTimerUI();
    timerInterval = setInterval(() => {
      timerSeconds -= 1;
      if (timerSeconds <= 5 && timerSeconds > 0) {
        playTone('tick');
      }
      if (timerSeconds <= 0) {
        timerSeconds = 0;
        stopTimer();
        playTone('wrong');
      }
      updateTimerUI();
    }, 1000);
  }

  // Clue Modal
  function openClue(catIdx, clueIdx) {
    const key = `${catIdx}-${clueIdx}`;
    const cat = DATA.categories[catIdx];
    const clue = cat.clues[clueIdx];
    const savedOutcome = state.clueOutcomes[key];
    const isDD = state.dailyDoubles.includes(key) && !state.used[key] && !savedOutcome;

    activeClue = {
      key,
      catIdx,
      clueIdx,
      value: clue.value,
      wager: savedOutcome ? savedOutcome.points : clue.value,
      isDailyDouble: state.dailyDoubles.includes(key),
      ddConfirmed: !isDD,
      answerShown: false,
    };

    resetTimer(20);
    renderClueModal();
    els.clueModal.classList.add('is-open');
    els.clueModal.setAttribute('aria-hidden', 'false');
    playTone(isDD ? 'dd' : 'open');
  }

  function toggleClueOutcome(teamId, type) {
    if (!activeClue) return;
    const key = activeClue.key;
    const currentPts = activeClue.isDailyDouble ? activeClue.wager : activeClue.value;
    const existing = state.clueOutcomes[key] || { points: currentPts, results: {} };
    const pts = existing.points;
    const results = { ...(existing.results || {}) };
    const prev = results[teamId];
    const winnerId = Object.keys(results).find((id) => results[id] === 'correct') || null;

    if (prev === type) {
      // Undo previous award/penalty
      const delta = type === 'correct' ? -pts : pts;
      delete results[teamId];
      adjustTeamScore(teamId, delta);
    } else if (type === 'correct') {
      if (winnerId && winnerId !== teamId) return;
      const delta = prev === 'wrong' ? pts * 2 : pts;
      results[teamId] = 'correct';
      playTone('correct');
      adjustTeamScore(teamId, delta);
    } else if (type === 'wrong') {
      if (winnerId) return;
      results[teamId] = 'wrong';
      playTone('wrong');
      adjustTeamScore(teamId, -pts);
    }

    if (Object.keys(results).length === 0) {
      delete state.clueOutcomes[key];
    } else {
      state.clueOutcomes[key] = { points: pts, results };
    }
    saveState();
    renderClueScoring();
  }

  function renderClueScoring() {
    if (!activeClue) return;
    const existing = state.clueOutcomes[activeClue.key];
    const pts = existing ? existing.points : (activeClue.isDailyDouble ? activeClue.wager : activeClue.value);
    const results = (existing && existing.results) || {};
    const winnerId = Object.keys(results).find((id) => results[id] === 'correct') || null;
    const winnerTeam = winnerId ? state.teams.find((t) => t.id === winnerId) : null;

    const labelEl = els.scoringPanel.querySelector('.scoring-label');
    if (labelEl) {
      labelEl.textContent = winnerTeam
        ? `Tildel point — ✓ ${winnerTeam.name} fik point (tryk igen for at fortryde)`
        : 'Tildel point — kun ét hold kan vinde spørgsmålet';
    }

    els.scoringTeams.innerHTML = '';

    state.teams.forEach((team) => {
      const status = results[team.id] || null;
      const row = document.createElement('div');
      row.className = `scoring-team-row${status === 'correct' ? ' is-winner' : ''}${status === 'wrong' ? ' is-wrong' : ''}`;

      const name = document.createElement('span');
      name.className = 'scoring-team-name';
      name.textContent = status === 'correct' ? `✓ ${team.name}` : status === 'wrong' ? `✕ ${team.name}` : team.name;

      const actions = document.createElement('div');
      actions.className = 'scoring-actions';

      const wrongBtn = document.createElement('button');
      wrongBtn.type = 'button';
      wrongBtn.className = 'btn btn-crimson btn-sm';
      wrongBtn.textContent = status === 'wrong' ? `Fortryd −${pts}` : `−${pts}`;
      wrongBtn.title = status === 'wrong' ? `Fortryd minuspoint for ${team.name}` : `Træk ${pts} fra ${team.name}`;
      wrongBtn.disabled = Boolean(winnerId);
      wrongBtn.addEventListener('click', () => toggleClueOutcome(team.id, 'wrong'));

      const correctBtn = document.createElement('button');
      correctBtn.type = 'button';
      correctBtn.className = 'btn btn-success btn-sm';
      correctBtn.textContent = status === 'correct' ? `✓ +${pts}` : `+${pts}`;
      correctBtn.title = status === 'correct' ? `Fortryd point til ${team.name}` : `Giv ${pts} til ${team.name}`;
      correctBtn.disabled = Boolean(winnerId && winnerId !== team.id);
      correctBtn.addEventListener('click', () => toggleClueOutcome(team.id, 'correct'));

      actions.appendChild(wrongBtn);
      actions.appendChild(correctBtn);
      row.appendChild(name);
      row.appendChild(actions);
      els.scoringTeams.appendChild(row);
    });
  }

  function renderClueModal() {
    if (!activeClue) return;
    const cat = DATA.categories[activeClue.catIdx];
    const clue = cat.clues[activeClue.clueIdx];
    const currentPoints = activeClue.isDailyDouble ? activeClue.wager : activeClue.value;

    els.clueCategory.textContent = cat.name;
    els.cluePoints.textContent = formatPoints(currentPoints);
    els.clueDialog.classList.toggle('is-daily-double', activeClue.isDailyDouble && !activeClue.ddConfirmed);
    els.btnToggleUsed.textContent = state.used[activeClue.key] ? 'Marker som ubrugt' : 'Marker som spillet';

    els.clueStage.innerHTML = '';

    if (activeClue.isDailyDouble && !activeClue.ddConfirmed) {
      els.clueTimerBtn.style.display = 'none';
      els.scoringPanel.style.display = 'none';
      els.btnRevealAnswer.style.display = 'none';

      const maxWager = Math.max(
        500,
        activeClue.value,
        ...state.teams.map((t) => Math.max(0, t.score))
      );

      const title = document.createElement('h2');
      title.className = 'dd-title';
      title.textContent = 'DAGENS DOBBELT!';

      const desc = document.createElement('p');
      desc.className = 'clue-text';
      desc.style.fontSize = '1.15rem';
      desc.textContent = `Vælg din indsats (op til ${formatPoints(maxWager)}) før spørgsmålet afsløres.`;

      const wagerRow = document.createElement('div');
      wagerRow.className = 'wager-row';

      const input = document.createElement('input');
      input.type = 'number';
      input.className = 'number-input';
      input.min = '0';
      input.max = String(maxWager);
      input.step = '50';
      input.value = String(activeClue.value);
      input.setAttribute('aria-label', 'Indsats til Dagens Dobbelt');

      const confirmBtn = document.createElement('button');
      confirmBtn.type = 'button';
      confirmBtn.className = 'btn btn-primary';
      confirmBtn.textContent = 'Vis spørgsmål';
      confirmBtn.addEventListener('click', () => {
        const parsed = parseInt(input.value, 10);
        const safeWager = Number.isFinite(parsed) ? Math.max(0, Math.min(maxWager, parsed)) : activeClue.value;
        activeClue.wager = safeWager;
        activeClue.ddConfirmed = true;
        renderClueModal();
      });

      wagerRow.appendChild(input);
      wagerRow.appendChild(confirmBtn);
      els.clueStage.appendChild(title);
      els.clueStage.appendChild(desc);
      els.clueStage.appendChild(wagerRow);
      return;
    }

    els.clueTimerBtn.style.display = 'inline-flex';
    els.scoringPanel.style.display = 'flex';
    els.btnRevealAnswer.style.display = 'inline-flex';
    els.btnRevealAnswer.textContent = activeClue.answerShown ? 'Skjul svar' : 'Vis svar';

    const text = document.createElement('p');
    text.className = 'clue-text';
    text.textContent = clue.clue;
    els.clueStage.appendChild(text);

    if (activeClue.answerShown) {
      const answerBox = document.createElement('div');
      answerBox.className = 'answer-box';
      answerBox.textContent = clue.answer;
      els.clueStage.appendChild(answerBox);
    }

    renderClueScoring();
  }

  function closeClue(markAsUsed = true) {
    if (!activeClue) return;
    stopTimer();
    if (markAsUsed) {
      state.used[activeClue.key] = true;
      saveState();
      renderBoard();
    }
    activeClue = null;
    els.clueModal.classList.remove('is-open');
    els.clueModal.setAttribute('aria-hidden', 'true');
  }

  // Final Jeopardy Modal
  function openFinalJeopardy() {
    finalState = {
      step: 'wager',
      wagers: {},
      results: {},
    };
    state.teams.forEach((t) => {
      finalState.wagers[t.id] = 0;
    });
    renderFinalModal();
    els.finalModal.classList.add('is-open');
    els.finalModal.setAttribute('aria-hidden', 'false');
    playTone('dd');
  }

  function closeFinalModal() {
    finalState = null;
    els.finalModal.classList.remove('is-open');
    els.finalModal.setAttribute('aria-hidden', 'true');
  }

  function renderFinalModal() {
    if (!finalState) return;
    els.finalCategory.textContent = `Finale-Jeopardy • ${DATA.finalJeopardy.category}`;
    els.finalStage.innerHTML = '';

    if (finalState.step === 'wager') {
      const heading = document.createElement('h2');
      heading.className = 'dd-title';
      heading.textContent = 'Sats til finalen';

      const sub = document.createElement('p');
      sub.className = 'clue-text';
      sub.style.fontSize = '1.05rem';
      sub.textContent = `Kategori: ${DATA.finalJeopardy.category}. Skriv hvert holds hemmelige indsats.`;

      const list = document.createElement('div');
      list.className = 'final-wager-list';

      state.teams.forEach((team) => {
        const max = Math.max(500, team.score);
        const item = document.createElement('div');
        item.className = 'final-wager-item';

        const label = document.createElement('label');
        label.htmlFor = `final-wager-${team.id}`;
        label.textContent = team.name;

        const meta = document.createElement('span');
        meta.className = 'final-wager-meta';
        meta.textContent = `Nuværende: ${formatPoints(team.score)} (maks. ${formatPoints(max)})`;

        const input = document.createElement('input');
        input.id = `final-wager-${team.id}`;
        input.type = 'number';
        input.className = 'number-input';
        input.min = '0';
        input.max = String(max);
        input.step = '50';
        input.value = String(finalState.wagers[team.id] ?? 0);
        input.addEventListener('input', () => {
          const val = parseInt(input.value, 10);
          finalState.wagers[team.id] = Number.isFinite(val) ? Math.max(0, Math.min(max, val)) : 0;
        });

        item.appendChild(label);
        item.appendChild(meta);
        item.appendChild(input);
        list.appendChild(item);
      });

      els.finalStage.appendChild(heading);
      els.finalStage.appendChild(sub);
      els.finalStage.appendChild(list);
      els.finalPrimaryBtn.style.display = 'inline-flex';
      els.finalPrimaryBtn.textContent = 'Vis finalespørgsmål';
      return;
    }

    if (finalState.step === 'clue') {
      const clueEl = document.createElement('p');
      clueEl.className = 'clue-text';
      clueEl.textContent = DATA.finalJeopardy.clue;
      els.finalStage.appendChild(clueEl);
      els.finalPrimaryBtn.style.display = 'inline-flex';
      els.finalPrimaryBtn.textContent = 'Vis svar & bedøm';
      return;
    }

    if (finalState.step === 'answer') {
      const clueEl = document.createElement('p');
      clueEl.className = 'clue-text';
      clueEl.style.fontSize = '1.25rem';
      clueEl.textContent = DATA.finalJeopardy.clue;

      const ansEl = document.createElement('div');
      ansEl.className = 'answer-box';
      ansEl.textContent = DATA.finalJeopardy.answer;

      const scoring = document.createElement('div');
      scoring.className = 'scoring-teams';
      scoring.style.width = '100%';

      state.teams.forEach((team) => {
        const wager = finalState.wagers[team.id] || 0;
        const row = document.createElement('div');
        row.className = 'scoring-team-row';

        const name = document.createElement('span');
        name.className = 'scoring-team-name';
        name.textContent = `${team.name} (${formatPoints(wager)})`;

        const actions = document.createElement('div');
        actions.className = 'scoring-actions';

        const wrongBtn = document.createElement('button');
        wrongBtn.type = 'button';
        wrongBtn.className = 'btn btn-crimson btn-sm';
        wrongBtn.textContent = 'Forkert';
        wrongBtn.style.opacity = finalState.results[team.id] === 'wrong' ? '1' : '0.6';
        wrongBtn.addEventListener('click', () => {
          finalState.results[team.id] = 'wrong';
          playTone('wrong');
          renderFinalModal();
        });

        const correctBtn = document.createElement('button');
        correctBtn.type = 'button';
        correctBtn.className = 'btn btn-success btn-sm';
        correctBtn.textContent = 'Rigtig';
        correctBtn.style.opacity = finalState.results[team.id] === 'correct' ? '1' : '0.6';
        correctBtn.addEventListener('click', () => {
          finalState.results[team.id] = 'correct';
          playTone('correct');
          renderFinalModal();
        });

        actions.appendChild(wrongBtn);
        actions.appendChild(correctBtn);
        row.appendChild(name);
        row.appendChild(actions);
        scoring.appendChild(row);
      });

      els.finalStage.appendChild(clueEl);
      els.finalStage.appendChild(ansEl);
      els.finalStage.appendChild(scoring);
      els.finalPrimaryBtn.style.display = 'inline-flex';
      els.finalPrimaryBtn.textContent = 'Afslut spil & kår vinder';
      return;
    }

    if (finalState.step === 'done') {
      const topScore = Math.max(...state.teams.map((t) => t.score));
      const winners = state.teams.filter((t) => t.score === topScore);
      const banner = document.createElement('div');
      banner.className = 'winner-banner';

      const title = document.createElement('h2');
      title.className = 'winner-title';
      title.textContent =
        winners.length === 1
          ? `Tillykke til ${winners[0].name}!`
          : `Uafgjort mellem ${winners.map((w) => w.name).join(' & ')}!`;

      const sub = document.createElement('p');
      sub.className = 'winner-subtitle';
      sub.textContent = `Slutresultat: ${formatPoints(topScore)} • Glædelig jul!`;

      banner.appendChild(title);
      banner.appendChild(sub);
      els.finalStage.appendChild(banner);
      els.finalPrimaryBtn.style.display = 'none';
    }
  }

  function advanceFinalModal() {
    if (!finalState) return;
    if (finalState.step === 'wager') {
      finalState.step = 'clue';
      renderFinalModal();
    } else if (finalState.step === 'clue') {
      finalState.step = 'answer';
      renderFinalModal();
    } else if (finalState.step === 'answer') {
      state.teams.forEach((team) => {
        const wager = finalState.wagers[team.id] || 0;
        const result = finalState.results[team.id];
        if (result === 'correct') team.score += wager;
        if (result === 'wrong') team.score -= wager;
      });
      saveState();
      renderScoreboard();
      finalState.step = 'done';
      playTone('correct');
      renderFinalModal();
    }
  }

  // Event bindings
  els.btnAddTeam.addEventListener('click', addTeam);
  els.btnFinal.addEventListener('click', openFinalJeopardy);

  els.btnSound.addEventListener('click', () => {
    state.soundEnabled = !state.soundEnabled;
    saveState();
    updateToolbarToggles();
  });

  els.btnSnow.addEventListener('click', () => {
    state.snowEnabled = !state.snowEnabled;
    saveState();
    updateToolbarToggles();
    renderSnow();
  });

  function openResetModal() {
    resetModalOpen = true;
    els.resetModal.classList.add('is-open');
    els.resetModal.setAttribute('aria-hidden', 'false');
  }

  function closeResetModal() {
    resetModalOpen = false;
    els.resetModal.classList.remove('is-open');
    els.resetModal.setAttribute('aria-hidden', 'true');
  }

  function confirmReset() {
    closeResetModal();
    state = defaultState();
    saveState();
    updateToolbarToggles();
    renderSnow();
    renderBoard();
    renderScoreboard();
  }

  els.btnReset.addEventListener('click', openResetModal);
  els.btnCancelReset.addEventListener('click', closeResetModal);
  els.btnConfirmReset.addEventListener('click', confirmReset);
  els.resetModal.addEventListener('click', (e) => {
    if (e.target === els.resetModal) closeResetModal();
  });

  els.clueTimerBtn.addEventListener('click', toggleTimer);

  els.btnRevealAnswer.addEventListener('click', () => {
    if (!activeClue) return;
    activeClue.answerShown = !activeClue.answerShown;
    renderClueModal();
  });

  els.btnToggleUsed.addEventListener('click', () => {
    if (!activeClue) return;
    state.used[activeClue.key] = !state.used[activeClue.key];
    saveState();
    renderBoard();
    renderClueModal();
  });

  els.btnCloseClue.addEventListener('click', () => closeClue(true));

  els.clueModal.addEventListener('click', (e) => {
    if (e.target === els.clueModal) closeClue(true);
  });

  els.finalPrimaryBtn.addEventListener('click', advanceFinalModal);
  els.finalCloseBtn.addEventListener('click', closeFinalModal);
  els.finalModal.addEventListener('click', (e) => {
    if (e.target === els.finalModal) closeFinalModal();
  });

  document.addEventListener('keydown', (e) => {
    if (resetModalOpen && e.key === 'Escape') {
      closeResetModal();
    } else if (activeClue) {
      if (e.key === 'Escape') {
        closeClue(true);
      } else if (e.key === ' ' && activeClue.ddConfirmed && e.target.tagName !== 'INPUT') {
        e.preventDefault();
        activeClue.answerShown = !activeClue.answerShown;
        renderClueModal();
      }
    } else if (finalState && e.key === 'Escape') {
      closeFinalModal();
    }
  });

  // Init
  updateToolbarToggles();
  renderSnow();
  renderBoard();
  renderScoreboard();
})();
