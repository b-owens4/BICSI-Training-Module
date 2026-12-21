(function () {
  "use strict";

  const LS_HISTORY = "bicsiTrainer.history";
  const LS_QSTATS = "bicsiTrainer.qstats";

  const QUESTIONS_BY_ID = {};
  QUESTION_BANK.forEach((q) => (QUESTIONS_BY_ID[q.id] = q));

  const QUESTIONS_BY_DOMAIN = {};
  DOMAINS.forEach((d) => (QUESTIONS_BY_DOMAIN[d.id] = []));
  QUESTION_BANK.forEach((q) => {
    if (!QUESTIONS_BY_DOMAIN[q.domain]) QUESTIONS_BY_DOMAIN[q.domain] = [];
    QUESTIONS_BY_DOMAIN[q.domain].push(q);
  });

  const domainName = (id) => {
    const d = DOMAINS.find((x) => x.id === id);
    return d ? d.name : id;
  };

  // ---------------- storage helpers ----------------

  function loadHistory() {
    try {
      const raw = localStorage.getItem(LS_HISTORY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function saveHistory(history) {
    localStorage.setItem(LS_HISTORY, JSON.stringify(history));
  }

  function loadQStats() {
    try {
      const raw = localStorage.getItem(LS_QSTATS);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  }

  function saveQStats(stats) {
    localStorage.setItem(LS_QSTATS, JSON.stringify(stats));
  }

  // ---------------- utility ----------------

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function weightedSample(pool, count, weightFn) {
    // Efraimidis-Spirakis weighted reservoir sampling without replacement
    const keyed = pool.map((item) => {
      const w = Math.max(weightFn(item), 0.0001);
      return { item, key: Math.pow(Math.random(), 1 / w) };
    });
    keyed.sort((a, b) => b.key - a.key);
    return keyed.slice(0, count).map((k) => k.item);
  }

  function formatDate(iso) {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) +
      " " + d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  }

  // ---------------- app state ----------------

  const state = {
    selectedDomains: new Set(DOMAINS.map((d) => d.id)),
    quiz: null, // { questions, index, responses[], flagged:Set<index>, mode: 'linear'|'review' }
    lastMissedIds: [],
  };

  // ---------------- element refs ----------------

  const el = {
    navStudy: document.getElementById("nav-study"),
    navHistory: document.getElementById("nav-history"),
    screenSetup: document.getElementById("screen-setup"),
    screenQuiz: document.getElementById("screen-quiz"),
    screenFlagged: document.getElementById("screen-flagged"),
    screenResults: document.getElementById("screen-results"),
    screenHistory: document.getElementById("screen-history"),

    domainList: document.getElementById("domain-list"),
    selectAll: document.getElementById("select-all"),
    selectNone: document.getElementById("select-none"),
    questionCount: document.getElementById("question-count"),
    prioritizeMissed: document.getElementById("prioritize-missed"),
    startQuiz: document.getElementById("start-quiz"),
    setupError: document.getElementById("setup-error"),
    overviewCard: document.getElementById("overview-card"),
    overviewBody: document.getElementById("overview-body"),

    quizExit: document.getElementById("quiz-exit"),
    quizProgressText: document.getElementById("quiz-progress-text"),
    progressFill: document.getElementById("progress-fill"),
    questionDomainTag: document.getElementById("question-domain-tag"),
    multiTag: document.getElementById("question-multi-tag"),
    questionText: document.getElementById("question-text"),
    questionImage: document.getElementById("question-image"),
    choiceList: document.getElementById("choice-list"),
    quizNext: document.getElementById("quiz-next"),
    flagToggle: document.getElementById("flag-toggle"),

    flaggedList: document.getElementById("flagged-list"),
    finishReview: document.getElementById("finish-review"),

    scoreCircle: document.getElementById("score-circle"),
    scorePercent: document.getElementById("score-percent"),
    scoreSummary: document.getElementById("score-summary"),
    domainBreakdown: document.getElementById("domain-breakdown"),
    reviewList: document.getElementById("review-list"),
    retryMissed: document.getElementById("retry-missed"),
    newQuiz: document.getElementById("new-quiz"),

    historyOverview: document.getElementById("history-overview"),
    weakDomains: document.getElementById("weak-domains"),
    historyList: document.getElementById("history-list"),
    clearHistory: document.getElementById("clear-history"),

    exportData: document.getElementById("export-data"),
    importData: document.getElementById("import-data"),
  };

  // ---------------- screen switching ----------------

  function showScreen(name) {
    ["screenSetup", "screenQuiz", "screenFlagged", "screenResults", "screenHistory"].forEach((k) => {
      el[k].hidden = true;
    });
    el["screen" + name].hidden = false;
    el.navStudy.classList.toggle("active", name === "Setup" || name === "Quiz" || name === "Flagged" || name === "Results");
    el.navHistory.classList.toggle("active", name === "History");
  }

  el.navStudy.addEventListener("click", () => {
    renderSetup();
    showScreen("Setup");
  });
  el.navHistory.addEventListener("click", () => {
    renderHistory();
    showScreen("History");
  });

  // ---------------- setup screen ----------------

  function renderDomainList() {
    el.domainList.innerHTML = "";
    DOMAINS.forEach((d) => {
      const count = (QUESTIONS_BY_DOMAIN[d.id] || []).length;
      const label = document.createElement("label");
      label.className = "domain-item";
      label.innerHTML =
        '<input type="checkbox" data-domain="' + d.id + '" ' +
        (state.selectedDomains.has(d.id) ? "checked" : "") + " />" +
        '<span>' + d.name + '</span>' +
        '<span class="count">' + count + '</span>';
      el.domainList.appendChild(label);
    });
    el.domainList.querySelectorAll("input[type=checkbox]").forEach((cb) => {
      cb.addEventListener("change", () => {
        if (cb.checked) state.selectedDomains.add(cb.dataset.domain);
        else state.selectedDomains.delete(cb.dataset.domain);
        renderQuestionCountOptions();
      });
    });
  }

  function selectedPool() {
    let pool = [];
    state.selectedDomains.forEach((id) => {
      pool = pool.concat(QUESTIONS_BY_DOMAIN[id] || []);
    });
    return pool;
  }

  function renderQuestionCountOptions() {
    const total = selectedPool().length;
    const options = [5, 10, 15, 20, 25, 30, 40, 50, 75, 100].filter((n) => n < total);
    options.push(total);
    const prevValue = el.questionCount.value;
    el.questionCount.innerHTML = "";
    options.forEach((n) => {
      const opt = document.createElement("option");
      opt.value = String(n);
      opt.textContent = n === total ? "All (" + total + ")" : String(n) + " questions";
      el.questionCount.appendChild(opt);
    });
    if (options.map(String).includes(prevValue)) {
      el.questionCount.value = prevValue;
    } else {
      // default to 20 if available, else the max
      el.questionCount.value = options.includes(20) ? "20" : String(options[options.length - 1] || 0);
    }
  }

  el.selectAll.addEventListener("click", () => {
    state.selectedDomains = new Set(DOMAINS.map((d) => d.id));
    renderDomainList();
    renderQuestionCountOptions();
  });
  el.selectNone.addEventListener("click", () => {
    state.selectedDomains = new Set();
    renderDomainList();
    renderQuestionCountOptions();
  });

  function renderOverview() {
    const history = loadHistory();
    if (history.length === 0) {
      el.overviewCard.hidden = true;
      return;
    }
    el.overviewCard.hidden = false;
    const totalAttempts = history.length;
    const avg = Math.round(
      history.reduce((sum, h) => sum + (h.correct / h.total) * 100, 0) / totalAttempts
    );
    const last = history[history.length - 1];
    el.overviewBody.innerHTML =
      '<div class="stat-grid">' +
      '<div class="stat-box"><div class="num">' + totalAttempts + '</div><div class="label">Attempts</div></div>' +
      '<div class="stat-box"><div class="num">' + avg + '%</div><div class="label">Avg score</div></div>' +
      '<div class="stat-box"><div class="num">' + Math.round((last.correct / last.total) * 100) + '%</div><div class="label">Last score</div></div>' +
      '</div>';
  }

  function renderSetup() {
    renderDomainList();
    renderQuestionCountOptions();
    renderOverview();
    el.setupError.hidden = true;
  }

  el.startQuiz.addEventListener("click", () => {
    const pool = selectedPool();
    if (pool.length === 0) {
      el.setupError.textContent = "Select at least one topic to start.";
      el.setupError.hidden = false;
      return;
    }
    const count = Math.min(parseInt(el.questionCount.value, 10) || pool.length, pool.length);
    const prioritize = el.prioritizeMissed.checked;
    const qstats = loadQStats();
    const questions = prioritize
      ? weightedSample(pool, count, (q) => 1 + (qstats[q.id] ? qstats[q.id].wrong * 2 : 0))
      : shuffle(pool).slice(0, count);
    startQuiz(questions);
  });

  // ---------------- quiz screen ----------------

  function startQuiz(questions) {
    state.quiz = {
      questions: questions,
      index: 0,
      responses: new Array(questions.length).fill(null), // {selected, isCorrect} per question index
      flagged: new Set(), // question indices flagged for review
      mode: "linear", // "linear" while working through the quiz, "review" while revisiting a flagged question
    };
    showScreen("Quiz");
    renderQuestion(0);
  }

  function updateFlagButton() {
    const flagged = state.quiz.flagged.has(state.quiz.index);
    el.flagToggle.classList.toggle("active", flagged);
    el.flagToggle.textContent = flagged ? "Flagged for review" : "Flag for review";
    el.flagToggle.setAttribute("aria-pressed", String(flagged));
  }

  function computeIsCorrect(q, selected) {
    if (q.multi) {
      if (!Array.isArray(selected) || selected.length === 0) return false;
      const a = new Set(selected);
      const b = new Set(q.correct);
      if (a.size !== b.size) return false;
      for (const x of a) if (!b.has(x)) return false;
      return true;
    }
    return selected === q.correct;
  }

  function renderQuestion(index) {
    const quiz = state.quiz;
    quiz.index = index;
    const q = quiz.questions[index];
    const existing = quiz.responses[index];

    el.quizProgressText.textContent = "Question " + (index + 1) + " of " + quiz.questions.length;
    el.progressFill.style.width = (index / quiz.questions.length) * 100 + "%";
    el.questionDomainTag.textContent = domainName(q.domain);
    el.multiTag.hidden = !q.multi;
    el.questionText.textContent = q.question;
    updateFlagButton();

    if (q.image) {
      el.questionImage.src = q.image;
      el.questionImage.alt = "Diagram for question " + (index + 1);
      el.questionImage.hidden = false;
    } else {
      el.questionImage.hidden = true;
      el.questionImage.removeAttribute("src");
    }

    const hasSelection = q.multi
      ? !!(existing && existing.selected && existing.selected.length > 0)
      : !!existing;
    el.quizNext.disabled = !hasSelection;
    el.quizNext.textContent = quiz.mode === "review"
      ? "Back to flagged list"
      : (index === quiz.questions.length - 1 ? "Finish" : "Next");

    const order = shuffle(q.choices.map((text, i) => ({ text, i })));

    el.choiceList.innerHTML = "";
    order.forEach((choice) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "choice-btn";
      btn.textContent = choice.text;
      const isSelected = q.multi
        ? !!(existing && existing.selected && existing.selected.includes(choice.i))
        : !!(existing && existing.selected === choice.i);
      if (isSelected) btn.classList.add("selected");
      btn.addEventListener("click", () => selectChoice(q, choice.i, btn));
      el.choiceList.appendChild(btn);
    });
  }

  function selectChoice(q, selectedIndex, btnEl) {
    const quiz = state.quiz;

    // no correct/incorrect reveal during the quiz — just show which one
    // is currently picked, so the user can change their mind freely
    // until they tap Next (or, for a flagged question, until they leave
    // the review screen). Results only appear on the summary at the end.
    let selected;
    if (q.multi) {
      const existing = quiz.responses[quiz.index];
      const current = existing && existing.selected ? existing.selected.slice() : [];
      const pos = current.indexOf(selectedIndex);
      if (pos === -1) current.push(selectedIndex);
      else current.splice(pos, 1);
      selected = current;
      btnEl.classList.toggle("selected");
    } else {
      Array.from(el.choiceList.children).forEach((btn) => {
        btn.classList.remove("selected");
      });
      btnEl.classList.add("selected");
      selected = selectedIndex;
    }

    quiz.responses[quiz.index] = {
      selected: selected,
      isCorrect: computeIsCorrect(q, selected),
    };

    const hasSelection = q.multi ? selected.length > 0 : true;
    el.quizNext.disabled = !hasSelection;
  }

  el.flagToggle.addEventListener("click", () => {
    const quiz = state.quiz;
    if (quiz.flagged.has(quiz.index)) quiz.flagged.delete(quiz.index);
    else quiz.flagged.add(quiz.index);
    updateFlagButton();
  });

  el.quizNext.addEventListener("click", () => {
    const quiz = state.quiz;

    if (quiz.mode === "review") {
      // came here from the flagged-questions list — go back to it
      quiz.mode = "linear";
      renderFlaggedScreen();
      showScreen("Flagged");
      return;
    }

    const nextIndex = quiz.index + 1;
    if (nextIndex >= quiz.questions.length) {
      if (quiz.flagged.size > 0) {
        renderFlaggedScreen();
        showScreen("Flagged");
      } else {
        finalizeAndShowResults();
      }
    } else {
      renderQuestion(nextIndex);
    }
  });

  function renderFlaggedScreen() {
    const quiz = state.quiz;
    const indices = Array.from(quiz.flagged).sort((a, b) => a - b);
    el.flaggedList.innerHTML = "";

    if (indices.length === 0) {
      el.flaggedList.innerHTML = '<p class="empty-note">No flagged questions left to review.</p>';
      return;
    }

    indices.forEach((idx) => {
      const q = quiz.questions[idx];
      const row = document.createElement("div");
      row.className = "flagged-item";
      row.innerHTML =
        '<span class="review-qnum">Question ' + (idx + 1) + ' &middot; ' + domainName(q.domain) + '</span>' +
        '<p class="flagged-qtext">' + q.question + '</p>' +
        '<div class="flagged-item-actions">' +
        '<button type="button" class="secondary-btn small-btn" data-action="review" data-idx="' + idx + '">Review answer</button>' +
        '<button type="button" class="link-btn" data-action="unflag" data-idx="' + idx + '">Unflag</button>' +
        '</div>';
      el.flaggedList.appendChild(row);
    });

    el.flaggedList.querySelectorAll('button[data-action="review"]').forEach((btn) => {
      btn.addEventListener("click", () => {
        state.quiz.mode = "review";
        renderQuestion(parseInt(btn.dataset.idx, 10));
        showScreen("Quiz");
      });
    });
    el.flaggedList.querySelectorAll('button[data-action="unflag"]').forEach((btn) => {
      btn.addEventListener("click", () => {
        state.quiz.flagged.delete(parseInt(btn.dataset.idx, 10));
        renderFlaggedScreen();
      });
    });
  }

  el.finishReview.addEventListener("click", () => finalizeAndShowResults());

  el.quizExit.addEventListener("click", () => {
    if (state.quiz && state.quiz.responses.some((r) => r !== null)) {
      if (!confirm("Exit this quiz? Your progress on this attempt won't be saved.")) return;
    }
    state.quiz = null;
    renderSetup();
    showScreen("Setup");
  });

  // ---------------- results screen ----------------

  function finalizeAndShowResults() {
    const quiz = state.quiz;
    const answers = quiz.questions.map((q, i) => {
      const r = quiz.responses[i];
      return {
        id: q.id,
        domain: q.domain,
        selected: r.selected,
        isCorrect: r.isCorrect,
        flagged: quiz.flagged.has(i),
      };
    });
    const total = answers.length;
    const correct = answers.filter((a) => a.isCorrect).length;

    const byDomain = {};
    answers.forEach((a) => {
      if (!byDomain[a.domain]) byDomain[a.domain] = { correct: 0, total: 0 };
      byDomain[a.domain].total += 1;
      if (a.isCorrect) byDomain[a.domain].correct += 1;
    });

    const missedIds = answers.filter((a) => !a.isCorrect).map((a) => a.id);
    state.lastMissedIds = missedIds;

    // per-question stats are finalized exactly once here, using whatever
    // each question's answer ended up being after any flagged review
    const qstats = loadQStats();
    answers.forEach((a) => {
      if (!qstats[a.id]) qstats[a.id] = { seen: 0, correct: 0, wrong: 0 };
      qstats[a.id].seen += 1;
      if (a.isCorrect) qstats[a.id].correct += 1;
      else qstats[a.id].wrong += 1;
    });
    saveQStats(qstats);

    const record = {
      date: new Date().toISOString(),
      domains: Object.keys(byDomain),
      total: total,
      correct: correct,
      byDomain: byDomain,
      missedIds: missedIds,
    };
    const history = loadHistory();
    history.push(record);
    saveHistory(history);

    renderResults(record, answers);
    showScreen("Results");
  }

  function renderResults(record, answers) {
    const pct = record.total ? Math.round((record.correct / record.total) * 100) : 0;
    el.scorePercent.textContent = pct + "%";
    el.scoreCircle.style.borderColor = pct >= 80 ? "#1f8a4c" : pct >= 60 ? "#e07a29" : "#c0392b";
    el.scoreSummary.textContent = record.correct + " correct out of " + record.total + " questions";

    el.domainBreakdown.innerHTML = "";
    Object.keys(record.byDomain).sort((a, b) => domainName(a).localeCompare(domainName(b))).forEach((id) => {
      const d = record.byDomain[id];
      const dpct = Math.round((d.correct / d.total) * 100);
      const row = document.createElement("div");
      row.className = "breakdown-row";
      row.innerHTML =
        '<span class="name">' + domainName(id) + '</span>' +
        '<span class="breakdown-bar"><span class="breakdown-bar-fill" style="width:' + dpct + '%"></span></span>' +
        '<span class="frac">' + d.correct + '/' + d.total + '</span>';
      el.domainBreakdown.appendChild(row);
    });

    // full question-by-question summary, in the order answered, showing
    // every question's status plus the correct answer
    el.reviewList.innerHTML = "";
    answers.forEach((a, i) => {
      const q = QUESTIONS_BY_ID[a.id];
      const item = document.createElement("div");
      item.className = "review-item";
      const yourAnswerText = q.multi
        ? (a.selected.length ? a.selected.map((idx) => q.choices[idx]).join("; ") : "(no answer selected)")
        : q.choices[a.selected];
      const correctAnswerText = q.multi
        ? q.correct.map((idx) => q.choices[idx]).join("; ")
        : q.choices[q.correct];
      let html =
        '<div class="review-item-head">' +
        '<span class="status-pill ' + (a.isCorrect ? "pill-correct" : "pill-incorrect") + '">' +
        (a.isCorrect ? "Correct" : "Incorrect") + '</span>' +
        '<span><span class="review-qnum">Question ' + (i + 1) + '</span>' +
        (a.flagged ? '<span class="flag-tag">Flagged</span>' : '') + '</span>' +
        '</div>';
      html += '<p class="rq">' + q.question + '</p>';
      if (q.image) {
        html += '<img class="review-image" src="' + q.image + '" alt="Diagram for question ' + (i + 1) + '" />';
      }
      html += '<div class="ra ' + (a.isCorrect ? "correct-answer" : "your-wrong") + '">Your answer: ' + yourAnswerText + '</div>';
      if (!a.isCorrect) {
        html += '<div class="ra correct-answer">Correct answer: ' + correctAnswerText + '</div>';
      }
      html += '<p class="explanation">' + q.explanation + '</p>';
      item.innerHTML = html;
      el.reviewList.appendChild(item);
    });
  }

  el.retryMissed.addEventListener("click", () => {
    if (state.lastMissedIds.length === 0) {
      alert("No missed questions to retry — start a new quiz instead.");
      return;
    }
    const questions = shuffle(state.lastMissedIds.map((id) => QUESTIONS_BY_ID[id]));
    startQuiz(questions);
  });

  el.newQuiz.addEventListener("click", () => {
    renderSetup();
    showScreen("Setup");
  });

  // ---------------- history screen ----------------

  function renderHistory() {
    const history = loadHistory();
    const qstats = loadQStats();

    if (history.length === 0) {
      el.historyOverview.innerHTML = '<p class="empty-note">No attempts yet. Complete a quiz to see stats here.</p>';
      el.weakDomains.innerHTML = '<p class="empty-note">Nothing to show yet.</p>';
      el.historyList.innerHTML = '<p class="empty-note">No past attempts.</p>';
      return;
    }

    const totalAttempts = history.length;
    const totalQuestions = history.reduce((s, h) => s + h.total, 0);
    const totalCorrect = history.reduce((s, h) => s + h.correct, 0);
    const avg = Math.round((totalCorrect / totalQuestions) * 100);

    el.historyOverview.innerHTML =
      '<div class="stat-grid">' +
      '<div class="stat-box"><div class="num">' + totalAttempts + '</div><div class="label">Attempts</div></div>' +
      '<div class="stat-box"><div class="num">' + totalQuestions + '</div><div class="label">Questions answered</div></div>' +
      '<div class="stat-box"><div class="num">' + avg + '%</div><div class="label">Overall accuracy</div></div>' +
      '</div>';

    // weak domains: aggregate byDomain across history
    const agg = {};
    history.forEach((h) => {
      Object.keys(h.byDomain).forEach((id) => {
        if (!agg[id]) agg[id] = { correct: 0, total: 0 };
        agg[id].correct += h.byDomain[id].correct;
        agg[id].total += h.byDomain[id].total;
      });
    });
    const weak = Object.keys(agg)
      .filter((id) => agg[id].total >= 3)
      .map((id) => ({ id, pct: agg[id].correct / agg[id].total, ...agg[id] }))
      .sort((a, b) => a.pct - b.pct)
      .slice(0, 5);

    if (weak.length === 0) {
      el.weakDomains.innerHTML = '<p class="empty-note">Answer at least 3 questions in a topic to see weak-area insights.</p>';
    } else {
      el.weakDomains.innerHTML = "";
      weak.forEach((w) => {
        const dpct = Math.round(w.pct * 100);
        const row = document.createElement("div");
        row.className = "breakdown-row";
        row.innerHTML =
          '<span class="name">' + domainName(w.id) + '</span>' +
          '<span class="breakdown-bar"><span class="breakdown-bar-fill" style="width:' + dpct + '%"></span></span>' +
          '<span class="frac">' + w.correct + '/' + w.total + '</span>';
        el.weakDomains.appendChild(row);
      });
    }

    el.historyList.innerHTML = "";
    history.slice().reverse().forEach((h) => {
      const pct = Math.round((h.correct / h.total) * 100);
      const row = document.createElement("div");
      row.className = "history-item";
      const domainLabel = h.domains.length === DOMAINS.length ? "All topics" : h.domains.map(domainName).join(", ");
      row.innerHTML =
        '<span><span class="hdate">' + formatDate(h.date) + '</span><br>' + domainLabel + '</span>' +
        '<span class="hscore">' + h.correct + '/' + h.total + ' (' + pct + '%)</span>';
      el.historyList.appendChild(row);
    });
  }

  el.clearHistory.addEventListener("click", () => {
    if (!confirm("Clear all saved history and stats on this device? This cannot be undone.")) return;
    localStorage.removeItem(LS_HISTORY);
    localStorage.removeItem(LS_QSTATS);
    renderHistory();
    renderOverview();
  });

  // ---------------- export / import ----------------

  el.exportData.addEventListener("click", () => {
    const data = {
      exportedAt: new Date().toISOString(),
      history: loadHistory(),
      qstats: loadQStats(),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "bicsi-trainer-progress-" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  });

  el.importData.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (!Array.isArray(data.history)) throw new Error("Invalid file");
        if (!confirm("Import will replace your current saved history/stats on this device. Continue?")) return;
        saveHistory(data.history || []);
        saveQStats(data.qstats || {});
        renderHistory();
        renderOverview();
        alert("Import complete.");
      } catch (err) {
        alert("Could not import this file — it doesn't look like a valid export.");
      }
      el.importData.value = "";
    };
    reader.readAsText(file);
  });

  // ---------------- init ----------------

  renderSetup();
  showScreen("Setup");
})();
