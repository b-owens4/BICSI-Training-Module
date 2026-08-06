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
    quiz: null, // { questions: [...], index, answers: [] }
    lastMissedIds: [],
  };

  // ---------------- element refs ----------------

  const el = {
    navStudy: document.getElementById("nav-study"),
    navHistory: document.getElementById("nav-history"),
    screenSetup: document.getElementById("screen-setup"),
    screenQuiz: document.getElementById("screen-quiz"),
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
    questionText: document.getElementById("question-text"),
    choiceList: document.getElementById("choice-list"),
    quizNext: document.getElementById("quiz-next"),

    scoreCircle: document.getElementById("score-circle"),
    scorePercent: document.getElementById("score-percent"),
    scoreSummary: document.getElementById("score-summary"),
    domainBreakdown: document.getElementById("domain-breakdown"),
    reviewList: document.getElementById("review-list"),
    showCorrectToo: document.getElementById("show-correct-too"),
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
    ["screenSetup", "screenQuiz", "screenResults", "screenHistory"].forEach((k) => {
      el[k].hidden = true;
    });
    el["screen" + name].hidden = false;
    el.navStudy.classList.toggle("active", name === "Setup" || name === "Quiz" || name === "Results");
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
    const options = [10, 20, 30, 50].filter((n) => n < total);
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
      answers: [], // finalized answers: { id, domain, selected, correct, isCorrect }
      pending: null, // current question's in-progress selection, not yet finalized
    };
    showScreen("Quiz");
    renderQuestion();
  }

  function renderQuestion() {
    const quiz = state.quiz;
    const q = quiz.questions[quiz.index];
    quiz.pending = null;
    el.quizProgressText.textContent = "Question " + (quiz.index + 1) + " of " + quiz.questions.length;
    el.progressFill.style.width = (quiz.index / quiz.questions.length) * 100 + "%";
    el.questionDomainTag.textContent = domainName(q.domain);
    el.questionText.textContent = q.question;
    el.quizNext.disabled = true;
    el.quizNext.textContent = quiz.index === quiz.questions.length - 1 ? "See results" : "Next";

    const order = shuffle(q.choices.map((text, i) => ({ text, i })));

    el.choiceList.innerHTML = "";
    order.forEach((choice) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "choice-btn";
      btn.textContent = choice.text;
      btn.addEventListener("click", () => selectChoice(q, choice.i, btn));
      el.choiceList.appendChild(btn);
    });
  }

  function selectChoice(q, selectedIndex, btnEl) {
    const isCorrect = selectedIndex === q.correct;
    const correctText = q.choices[q.correct];

    // re-evaluate feedback styling on every click so the user can change
    // their answer freely until they tap Next
    Array.from(el.choiceList.children).forEach((btn) => {
      btn.classList.remove("selected", "incorrect");
      btn.classList.toggle("correct", btn.textContent === correctText);
    });
    btnEl.classList.add("selected");
    if (!isCorrect) btnEl.classList.add("incorrect");

    state.quiz.pending = {
      id: q.id,
      domain: q.domain,
      selected: selectedIndex,
      correct: q.correct,
      isCorrect: isCorrect,
    };

    el.quizNext.disabled = false;
  }

  el.quizNext.addEventListener("click", () => {
    const quiz = state.quiz;
    if (quiz.pending) {
      // finalize the current selection: record the answer and update
      // per-question stats exactly once, now that it's locked in
      quiz.answers.push(quiz.pending);
      const qstats = loadQStats();
      const id = quiz.pending.id;
      if (!qstats[id]) qstats[id] = { seen: 0, correct: 0, wrong: 0 };
      qstats[id].seen += 1;
      if (quiz.pending.isCorrect) qstats[id].correct += 1;
      else qstats[id].wrong += 1;
      saveQStats(qstats);
      quiz.pending = null;
    }
    quiz.index += 1;
    if (quiz.index >= quiz.questions.length) {
      finishQuiz();
    } else {
      renderQuestion();
    }
  });

  el.quizExit.addEventListener("click", () => {
    if (state.quiz && (state.quiz.answers.length > 0 || state.quiz.pending)) {
      if (!confirm("Exit this quiz? Your progress on this attempt won't be saved.")) return;
    }
    state.quiz = null;
    renderSetup();
    showScreen("Setup");
  });

  // ---------------- results screen ----------------

  function finishQuiz() {
    const quiz = state.quiz;
    const answers = quiz.answers;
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

    function renderReviewList() {
      const showCorrect = el.showCorrectToo.checked;
      el.reviewList.innerHTML = "";
      const toShow = answers.filter((a) => !a.isCorrect || showCorrect);
      if (toShow.length === 0) {
        el.reviewList.innerHTML = '<p class="empty-note">No missed questions &mdash; nice work.</p>';
        return;
      }
      toShow.forEach((a) => {
        const q = QUESTIONS_BY_ID[a.id];
        const item = document.createElement("div");
        item.className = "review-item";
        let html = '<p class="rq">' + q.question + '</p>';
        if (!a.isCorrect) {
          html += '<div class="ra your-wrong">Your answer: ' + q.choices[a.selected] + '</div>';
          html += '<div class="ra correct-answer">Correct answer: ' + q.choices[a.correct] + '</div>';
        } else {
          html += '<div class="ra correct-answer">Correct: ' + q.choices[a.correct] + '</div>';
        }
        html += '<p class="explanation">' + q.explanation + '</p>';
        item.innerHTML = html;
        el.reviewList.appendChild(item);
      });
    }
    renderReviewList();
    el.showCorrectToo.onchange = renderReviewList;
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
