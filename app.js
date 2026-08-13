(function () {
  const STORAGE_KEY = "cyber-math-settings";
  const math = window.CyberMath;

  const els = {
    views: {
      setup: document.getElementById("view-setup"),
      play: document.getElementById("view-play"),
      summary: document.getElementById("view-summary"),
    },
    opGroup: document.getElementById("op-group"),
    rangeGroup: document.getElementById("range-group"),
    modeGroup: document.getElementById("mode-group"),
    startBtn: document.getElementById("start-btn"),
    endBtn: document.getElementById("end-btn"),
    againBtn: document.getElementById("again-btn"),
    settingsBtn: document.getElementById("settings-btn"),
    submitBtn: document.getElementById("submit-btn"),
    continueBtn: document.getElementById("continue-btn"),
    answerForm: document.getElementById("answer-form"),
    answerInput: document.getElementById("answer-input"),
    feedback: document.getElementById("feedback"),
    equation: document.getElementById("equation"),
    valueA: document.getElementById("value-a"),
    valueB: document.getElementById("value-b"),
    valueResult: document.getElementById("value-result"),
    slotA: document.getElementById("slot-a"),
    slotB: document.getElementById("slot-b"),
    slotResult: document.getElementById("slot-result"),
    symbol: document.getElementById("symbol"),
    timer: document.getElementById("stat-time"),
    streak: document.getElementById("stat-streak"),
    accuracy: document.getElementById("stat-accuracy"),
    answered: document.getElementById("stat-answered"),
    summaryTime: document.getElementById("summary-time"),
    summaryScore: document.getElementById("summary-score"),
    summaryAccuracy: document.getElementById("summary-accuracy"),
    summaryStreak: document.getElementById("summary-streak"),
    live: document.getElementById("live"),
  };

  const state = {
    view: "setup",
    config: math.normalizeConfig(loadSettings()),
    question: null,
    awaitingContinue: false,
    stats: emptyStats(),
    timerId: null,
    pausedAt: null,
  };

  function emptyStats() {
    return {
      startedAt: 0,
      elapsedMs: 0,
      correct: 0,
      total: 0,
      streak: 0,
      bestStreak: 0,
    };
  }

  function loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveSettings() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.config));
    } catch {
      // Ignore quota / private-mode failures.
    }
  }

  function showView(name) {
    state.view = name;
    Object.entries(els.views).forEach(([key, node]) => {
      const active = key === name;
      node.hidden = !active;
      node.classList.toggle("is-active", active);
    });
  }

  function renderChoices() {
    els.opGroup.innerHTML = "";
    Object.values(math.OPERATIONS).forEach((op) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "choice";
      btn.dataset.operation = op.id;
      btn.setAttribute("aria-pressed", String(state.config.operations.includes(op.id)));
      btn.innerHTML =
        '<span class="choice-symbol">' +
        op.symbol +
        '</span><span class="choice-label">' +
        op.label +
        "</span>";
      btn.addEventListener("click", () => toggleOperation(op.id));
      els.opGroup.appendChild(btn);
    });

    els.rangeGroup.innerHTML = "";
    math.RANGES.forEach((range) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "choice choice-compact";
      btn.dataset.range = range.id;
      btn.setAttribute("aria-pressed", String(state.config.range === range.id));
      btn.textContent = range.label;
      btn.addEventListener("click", () => setRange(range.id));
      els.rangeGroup.appendChild(btn);
    });

    els.modeGroup.innerHTML = "";
    math.MODES.forEach((mode) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "choice choice-stack";
      btn.dataset.mode = mode.id;
      btn.setAttribute("aria-pressed", String(state.config.mode === mode.id));
      btn.innerHTML =
        '<span class="choice-label">' +
        mode.label +
        '</span><span class="choice-example">' +
        mode.example +
        "</span>";
      btn.addEventListener("click", () => setMode(mode.id));
      els.modeGroup.appendChild(btn);
    });
  }

  function toggleOperation(id) {
    const selected = new Set(state.config.operations);
    if (selected.has(id)) {
      if (selected.size === 1) {
        announce("Keep at least one operation selected.");
        return;
      }
      selected.delete(id);
    } else {
      selected.add(id);
    }
    state.config.operations = Object.keys(math.OPERATIONS).filter((op) => selected.has(op));
    saveSettings();
    renderChoices();
  }

  function setRange(id) {
    state.config.range = id;
    saveSettings();
    renderChoices();
  }

  function setMode(id) {
    state.config.mode = id;
    saveSettings();
    renderChoices();
  }

  function announce(text) {
    els.live.textContent = text;
  }

  function startSession() {
    state.config = math.normalizeConfig(state.config);
    saveSettings();
    state.stats = emptyStats();
    state.stats.startedAt = Date.now();
    state.awaitingContinue = false;
    state.question = math.generateQuestion(state.config);
    showView("play");
    renderQuestion();
    updatePlayStats();
    startTimer();
    els.answerInput.focus();
  }

  function endSession() {
    stopTimer();
    if (state.stats.total === 0 && state.view === "play") {
      showView("setup");
      return;
    }
    renderSummary();
    showView("summary");
  }

  function startTimer() {
    stopTimer();
    state.pausedAt = null;
    state.timerId = setInterval(updatePlayStats, 250);
  }

  function stopTimer() {
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  function elapsedMs() {
    if (!state.stats.startedAt) {
      return 0;
    }
    if (state.pausedAt) {
      return state.pausedAt - state.stats.startedAt;
    }
    return Date.now() - state.stats.startedAt;
  }

  function updatePlayStats() {
    const stats = state.stats;
    els.timer.textContent = math.formatElapsed(elapsedMs());
    els.streak.textContent = String(stats.streak);
    els.answered.textContent = String(stats.total);
    els.accuracy.textContent = math.accuracyPercent(stats.correct, stats.total) + "%";
  }

  function renderQuestion() {
    const q = state.question;
    const slots = {
      a: { node: els.slotA, value: els.valueA, text: q.a },
      b: { node: els.slotB, value: els.valueB, text: q.b },
      result: { node: els.slotResult, value: els.valueResult, text: q.result },
    };

    els.symbol.textContent = q.symbol;
    Object.entries(slots).forEach(([key, slot]) => {
      const missing = key === q.hidden;
      slot.node.classList.toggle("is-missing", missing);
      slot.value.textContent = missing ? "?" : String(slot.text);
    });

    els.equation.classList.remove("is-correct", "is-wrong");
    els.answerInput.value = "";
    els.answerInput.disabled = false;
    els.submitBtn.disabled = false;
    els.continueBtn.hidden = true;
    els.answerForm.hidden = false;
    hideFeedback();
    state.awaitingContinue = false;
  }

  function hideFeedback() {
    els.feedback.hidden = true;
    els.feedback.textContent = "";
    els.feedback.className = "feedback";
  }

  function showFeedback(type, text) {
    els.feedback.hidden = false;
    els.feedback.className = "feedback is-" + type;
    els.feedback.textContent = text;
    announce(text);
  }

  function submitAnswer(event) {
    event.preventDefault();
    if (state.view !== "play" || state.awaitingContinue) {
      return;
    }

    const result = math.checkAnswer(state.question, els.answerInput.value);
    if (!result.valid) {
      showFeedback("error", "Enter a whole number.");
      els.answerInput.focus();
      return;
    }

    state.stats.total += 1;
    if (result.correct) {
      state.stats.correct += 1;
      state.stats.streak += 1;
      state.stats.bestStreak = Math.max(state.stats.bestStreak, state.stats.streak);
      els.equation.classList.add("is-correct");
      const streakNote = state.stats.streak > 1 ? "  ·  streak " + state.stats.streak : "";
      showFeedback("success", "Correct" + streakNote);
      lockForContinue(true);
    } else {
      state.stats.streak = 0;
      els.equation.classList.add("is-wrong");
      showFeedback("error", "Answer: " + state.question.answer);
      lockForContinue(false);
    }
    updatePlayStats();
  }

  function lockForContinue(autoAdvance) {
    state.awaitingContinue = true;
    els.answerInput.disabled = true;
    els.submitBtn.disabled = true;
    els.answerForm.hidden = true;
    els.continueBtn.hidden = false;
    els.continueBtn.focus();
    if (autoAdvance) {
      window.setTimeout(() => {
        if (state.view === "play" && state.awaitingContinue) {
          nextQuestion();
        }
      }, 700);
    }
  }

  function nextQuestion() {
    if (state.view !== "play") {
      return;
    }
    state.question = math.generateQuestion(state.config, math.createRng(), state.question);
    renderQuestion();
    els.answerInput.focus();
  }

  function renderSummary() {
    const stats = state.stats;
    els.summaryTime.textContent = math.formatElapsed(elapsedMs());
    els.summaryScore.textContent = stats.correct + " / " + stats.total;
    els.summaryAccuracy.textContent = math.accuracyPercent(stats.correct, stats.total) + "%";
    els.summaryStreak.textContent = String(stats.bestStreak);
  }

  function onVisibility() {
    if (state.view !== "play") {
      return;
    }
    if (document.hidden) {
      if (!state.pausedAt) {
        state.pausedAt = Date.now();
        stopTimer();
      }
    } else if (state.pausedAt) {
      const pausedFor = Date.now() - state.pausedAt;
      state.stats.startedAt += pausedFor;
      state.pausedAt = null;
      startTimer();
    }
  }

  function onDocumentKey(event) {
    if (event.key === "Escape" && state.view === "play") {
      event.preventDefault();
      endSession();
    }
  }

  function init() {
    renderChoices();
    els.startBtn.addEventListener("click", startSession);
    els.endBtn.addEventListener("click", endSession);
    els.againBtn.addEventListener("click", startSession);
    els.settingsBtn.addEventListener("click", () => showView("setup"));
    els.answerForm.addEventListener("submit", submitAnswer);
    els.continueBtn.addEventListener("click", nextQuestion);
    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("keydown", onDocumentKey);
    showView("setup");
  }

  init();
})();
