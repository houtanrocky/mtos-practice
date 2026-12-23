"use strict";

const activities = {
  1: { name: "Mid", symbol: "M", description: "Build confidence with central definitions and standard computations." },
  2: { name: "Hard", symbol: "H", description: "Apply ideas carefully across multiple steps and representations." },
  3: { name: "Harder", symbol: "↑", description: "Handle changed assumptions, edge cases, and linked concepts." },
  4: { name: "Hardest", symbol: "★", description: "Synthesize ideas, classify cases, and justify every step." },
  review: { name: "Review queue", symbol: "↻", description: "Retry missed, hinted, and skipped questions until you solve them unaided." },
  mock: { name: "Mock exam", symbol: "◷", description: "Five written questions modeled on the midterm, each worth 20 points." }
};
const difficultyNames = ["", "Mid", "Hard", "Harder", "Hardest"];
const topicInfo = {
  "Groups and fields": "Operations, inverses, and the algebraic structures used by the course.",
  Operations: "Unusual vector addition and scalar multiplication; test the vector space axioms.",
  ODEs: "Characteristic roots, solution spaces, and boundary conditions.",
  Subspaces: "Kernels, closure tests, endpoint constraints, and dimension.",
  "Inner products": "Bilinearity, symmetry, positivity, and weighted geometry.",
  Independence: "Relations between functions, domains, and dimension of spans.",
  Orthogonality: "Integral inner products, orthogonal families, and Gram–Schmidt.",
  Norms: "Norm axioms, inequalities, and geometry of distance.",
  Adjoints: "Move operators between inner product slots and derive matrix formulas.",
  Matrices: "Rank, inverses, definiteness, eigenvalues, and pseudoinverses.",
  "State equations": "Convert differential equations to systems and solve with transforms."
};
const topicKeys = [...new Set(bank.map(q => q.family))];
for (const topic of topicKeys) activities["topic:" + topic] = {
  name: topic, symbol: "∿", description: topicInfo[topic] || "Practice and review this subject."
};
const byId = new Map(bank.map(q => [q.id, q]));
const screen = document.querySelector("#screen");
const navigation = document.querySelector("#navigation");
const locationLabel = document.querySelector("#location");
const storageLabel = document.querySelector("#storage-status");
const localNotesAvailable = location.protocol === "file:" || location.hostname === "localhost" || location.hostname === "127.0.0.1";
const storageKey = "systems-practice-v1";
const initialState = () => ({ active: "1", sessions: {}, history: {}, previousMock: [] });
let state = initialState();

try {
  const saved = localStorage.getItem(storageKey);
  if (saved) {
    const parsed = JSON.parse(saved);
    if (activities[parsed.active] && parsed.sessions && parsed.history &&
        Object.values(parsed.sessions).every(run => run.ids.every(id => byId.has(id)))) {
      state = { ...state, ...parsed };
    }
  }
  save();
} catch {
  storageLabel.textContent = "Progress is available for this window only";
}

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    storageLabel.textContent = "Progress is available for this window only";
  }
}

function shuffled(values) {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function el(tag, attrs, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value !== null && value !== undefined && value !== false) node.setAttribute(key, value === true ? "" : value);
  }
  node.append(...children.filter(child => child !== null && child !== undefined));
  return node;
}

function button(label, type, callback, attrs) {
  const node = el("button", { type: "button", class: type, ...attrs }, label);
  node.addEventListener("click", callback);
  return node;
}

function reviewIds() {
  return bank.filter(q => state.history[q.id]?.review).map(q => q.id);
}

function completedCount(ids) {
  return ids.filter(id => state.history[id]?.mastered).length;
}

function levelIds(level) {
  return bank.filter(q => String(q.level) === level).map(q => q.id);
}
function topicIds(topic) { return bank.filter(q => q.family === topic).map(q => q.id); }

function currentRun() {
  return state.sessions[state.active];
}

function createRun(mode) {
  let ids;
  if (mode === "mock") {
    ids = mockPools.map((pool, i) => shuffled(pool.filter(id => id !== state.previousMock[i]))[0]);
    state.previousMock = [...ids];
  } else {
    ids = shuffled(mode === "review" ? reviewIds() : mode.startsWith("topic:") ? topicIds(mode.slice(6)) : levelIds(mode));
  }
  if (!ids.length) return;
  const order = Object.fromEntries(ids.map(id => [id, shuffled(byId.get(id).options.map((_, i) => i))]));
  state.sessions[mode] = { ids, order, index: 0, responses: {}, started: Date.now(), finished: null, summary: false };
}

function selectActivity(mode) {
  state.active = mode;
  if (!currentRun() && /^[1234]$/.test(mode)) createRun(mode);
  refresh("activity-title");
}

function refresh(focusId) {
  save();
  render();
  if (focusId) document.getElementById(focusId)?.focus();
}

function responseFor(run, id) {
  return run.responses[id] ??= { text: "", selected: null, hint: false, status: null, proof: false, result: false };
}

function notePractice(id, answer) {
  const record = state.history[id] ??= { attempts: 0, mastered: false, review: false };
  record.attempts++;
  record.mastered = answer.status === "correct" && !answer.hint;
  record.review = !record.mastered;
}

function renderNavigation() {
  const groups = [
    { title: "Difficulty", keys: ["1", "2", "3", "4"] },
    { title: "Subjects · question bank", keys: topicKeys.map(topic => "topic:" + topic) },
    { title: "Assessment", keys: ["review", "mock"] }
  ];
  navigation.replaceChildren(...groups.map(group =>
    el("div", { class: "nav-group" }, el("p", { class: "nav-heading" }, group.title),
      ...group.keys.map(key => {
        let count = "";
        if (/^[1234]$/.test(key)) {
          const ids = levelIds(key);
          count = completedCount(ids) + "/" + ids.length;
        } else if (key.startsWith("topic:")) {
          count = String(topicIds(key.slice(6)).length);
        } else if (key === "review") {
          count = String(reviewIds().length);
        }
        const item = button("", "nav-button", () => selectActivity(key), {
          "aria-current": state.active === key ? "page" : null
        });
        item.replaceChildren(el("span", { class: "nav-symbol", "aria-hidden": "true" }, activities[key].symbol),
          el("span", {}, activities[key].name), el("span", { class: "nav-count" }, count));
        return item;
      }))));
}

function topicCatalog(topic) {
  const ids = topicIds(topic);
  const counts = [1,2,3,4].map(level => ids.filter(id => byId.get(id).level === level).length);
  const videoQuery = encodeURIComponent("Mathematical Theory of Systems " + topic + " lecture");
  const card = el("article", { class: "card topic-catalog" },
    el("div", { class: "topic-actions" },
      button("Practice all " + ids.length + " questions", "primary", () => { createRun(state.active); refresh("question-title"); }),
      button("Back to levels", "secondary", () => selectActivity("1"))),
    el("div", { class: "level-map", role: "img", "aria-label": "Difficulty distribution: Mid " + counts[0] + ", Hard " + counts[1] + ", Harder " + counts[2] + ", Hardest " + counts[3] },
      ...counts.map((n,i) => el("div", { class: "level-cell level-" + (i+1) },
        el("strong", {}, ["Mid","Hard","Harder","Hardest"][i]), el("span", {}, ["Core ideas","Multi-step application","Changed assumptions","Synthesis and proof"][i]),
        el("b", {}, n + (n===1 ? " question" : " questions"))))),
    el("p", { class: "resource-line" }, "Reference: ", localNotesAvailable
      ? el("a", { href: "../previous_notes.pdf", target: "_blank", rel: "noreferrer" }, "open the complete previous notes")
      : "previous notes stay local; page references are shown with each solution",
      " · Optional video search: ", el("a", { href: "https://www.youtube.com/results?search_query=" + videoQuery, target: "_blank", rel: "noreferrer" }, "find a lecture on this subject"),
      " (internet required; questions, solutions, and notes work offline)."),
    el("h2", {}, "Question index · solutions open on demand"),
    el("p", { class: "muted" }, "Choose a prompt to reveal its worked solution. Each solution includes a proof check and a page reference to the original notes."),
    el("ol", { class: "catalog-list" }, ...ids.map((id, i) => {
      const q = byId.get(id);
      const item = el("li", { class: "catalog-item" },
        el("span", { class: "difficulty", title: difficultyNames[q.level] }, difficultyNames[q.level]),
        el("div", { class: "catalog-body" },
          el("strong", {}, (i+1) + ". " + q.title),
          el("p", {}, q.prompt),
          el("details", { id: "solution-" + q.id },
            el("summary", {}, "Open worked solution ↘"),
            el("p", {}, q.solution),
            el("p", {}, el("strong", {}, "Proof check: "), q.proof),
            el("p", { class: "muted" }, q.source, localNotesAvailable ? el("span", {}, " · ", el("a", {
              href: "../previous_notes.pdf#page=" + (Number((q.source.match(/pp\.\s*(\d+)/) || [])[1]) || 1),
              target: "_blank", rel: "noreferrer"
            }, "open matching notes page ↗")) : null),
            button("Back to question index ↑", "quiet", () => {
              document.getElementById("solution-" + q.id).open = false;
              document.getElementById("solution-" + q.id).scrollIntoView({ behavior: "smooth", block: "center" });
            }))));
      return item;
    })));
  return card;
}

function hero() {
  const activity = activities[state.active];
  return el("div", { class: "hero" },
    el("div", {}, el("div", { class: "eyebrow" }, /^[1234]$/.test(state.active) ? activities[state.active].name + " difficulty" : "Assessment"),
      el("h1", { id: "activity-title", tabindex: "-1" }, activity.name),
      el("p", {}, activity.description)),
    el("div", { class: "hero-score" }, el("strong", {}, String(completedCount(bank.map(q => q.id))) + " / " + bank.length),
      el("span", {}, "Solved unaided")));
}

function startCard(mode) {
  const mock = mode === "mock";
  const count = reviewIds().length;
  return el("article", { class: "card" },
    el("h2", {}, mock ? "Written mock" : count ? "Questions to revisit" : "You're caught up"),
    el("p", {}, mock
      ? "Write a result and a proof for each question. Move freely between questions and submit when you are ready to see the worked solutions and mark your exam."
      : count
        ? count + (count === 1 ? " question is waiting." : " questions are waiting.")
        : "Miss, skip, or use a hint on a practice question to send it here."),
    mock || count ? button(mock ? "Start mock exam" : "Start review", "primary", () => {
      createRun(mode);
      refresh("question-title");
    }) : button("Back to practice", "secondary", () => selectActivity("1")));
}

function timerText(run) {
  const seconds = Math.max(0, Math.floor(((run.finished ?? Date.now()) - run.started) / 1000));
  return String(Math.floor(seconds / 60)).padStart(2, "0") + ":" + String(seconds % 60).padStart(2, "0");
}

function goTo(run, index) {
  run.index = index;
  run.summary = false;
  refresh("question-title");
}

function showSummary(run) {
  run.summary = true;
  refresh("summary-title");
}

function sessionBar(run, mock) {
  const at = run.index;
  const done = run.ids.filter(id => mock ? run.responses[id]?.text.trim() : run.responses[id]?.status).length;
  const label = mock ? (run.finished ? "Submitted" : done + " of " + run.ids.length + " drafted") : "Question " + (at + 1) + " of " + run.ids.length;
  return el("div", { class: "session-bar" },
    el("div", { class: "steps", "aria-label": "Question navigation" },
      ...run.ids.map((id, i) => button(String(i + 1), "step", () => goTo(run, i), {
        "aria-label": "Question " + (i + 1),
        "aria-current": run.index === i && !run.summary ? "step" : null,
        "data-done": String(Boolean(mock ? run.responses[id]?.text.trim() : run.responses[id]?.status))
      }))),
    el("div", { class: "session-status" }, label,
      mock ? el("span", { id: "timer", "aria-label": "Elapsed time" }, " · " + timerText(run)) : null));
}

function proofEditor(answer, readOnly, mock) {
  const field = el("textarea", { id: "working", readonly: readOnly, maxlength: "12000",
    placeholder: mock ? "Write your conclusion and justification…" : "Write a proof, computation, or counterexample…" });
  field.value = answer.text;
  field.addEventListener("input", () => {
    answer.text = field.value;
    save();
    if (mock) {
      const run = currentRun();
      const session = screen.querySelector(".session-bar");
      session.replaceWith(sessionBar(run, true));
    }
  });
  return el("div", {}, el("label", { class: "reason-label", for: "working" }, mock ? "Written answer" : "Your reasoning"), field);
}

function checkMark(label, initial, update, id) {
  const field = el("input", { type: "checkbox", checked: initial, id });
  field.addEventListener("change", () => update(field.checked));
  return el("label", { class: "check" }, field, el("span", {}, label));
}

function svgEl(tag, attrs = {}) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
}

function questionVisualization(q) {
  const topic = q.family;
  const control = el("input", { type: "range", min: "-2", max: "2", step: "0.1", value: "1", "aria-label": "Change the visualization parameter" });
  const output = el("output", { class: "viz-output" });
  const svg = svgEl("svg", { viewBox: "0 0 320 190", role: "img", "aria-label": "Interactive mathematical diagram" });
  const defs = svgEl("defs");
  const marker = svgEl("marker", { id: "arrowhead", markerWidth: "8", markerHeight: "8", refX: "6", refY: "3", orient: "auto" });
  marker.append(svgEl("path", { d: "M0,0 L0,6 L6,3 z", fill: "#285d9c" }));
  defs.append(marker);
  svg.append(defs);
  svg.append(svgEl("path", { d: "M36 95H294 M160 165V20", class: "viz-axis" }));
  const curve = svgEl("path", { class: "viz-curve" });
  const arrow = svgEl("path", { class: "viz-arrow" });
  svg.append(curve, arrow);
  const name = el("label", { class: "viz-control" }, "Explore parameter ", control);

  function update() {
    const t = Number(control.value);
    const points = [];
    let description;
    if (topic === "ODEs") {
      const lambda = t;
      const ys = [];
      for (let i=0;i<=40;i++) {
        const x=i/40;
        const y=lambda > .02 ? Math.cos(Math.sqrt(lambda)*x) : lambda < -.02 ? Math.cosh(Math.sqrt(-lambda)*x) : 1;
        ys.push(y);
      }
      const scale = 45 / Math.max(1, ...ys.map(Math.abs));
      ys.forEach((y,i)=>points.push((36+i*6.45)+","+(95-y*scale)));
      description = "For u″ + " + lambda.toFixed(1) + "u = 0 with u(0)=1, u′(0)=0: " + (lambda > .02 ? "oscillating cosine solution." : lambda < -.02 ? "hyperbolic cosine solution." : "constant solution at the zero parameter.");
    } else if (topic === "Independence") {
      for(let i=0;i<=40;i++){const x=-1+2*i/40; const y=1+t*x; points.push((36+i*6.45)+","+(95-y*30));}
      description = "The graph shows f(x)=1 + ("+t.toFixed(1)+")x on [−1,1]. Changing a coefficient changes the function; a dependence claim must hold at every x.";
    } else if (topic === "Subspaces") {
      description = "The displayed vector is t(1,−1), which stays on the kernel line x+y=0 for every real scalar t.";
    } else if (topic === "Matrices" || topic === "Adjoints" || topic === "State equations") {
      description = "Input v=(1,"+t.toFixed(1)+") is mapped by A=[[1,1],[0,1]] to Av=("+(1+t).toFixed(1)+","+t.toFixed(1)+"). The picture updates with the input.";
    } else if (topic === "Inner products" || topic === "Orthogonality" || topic === "Norms") {
      description = "The vector is v=(1,"+t.toFixed(1)+"). Its Euclidean length is "+Math.sqrt(1+t*t).toFixed(2)+"; compare its direction with the vertical axis.";
    } else if (topic === "Operations" || topic === "Groups and fields") {
      description = "On the positive reals, the logarithm turns multiplication into addition: ln(xy)=ln(x)+ln(y). The slider moves the second logarithmic coordinate to "+t.toFixed(1)+".";
    } else {
      description = "Adjust the parameter to see how a scalar changes the vector shown in the plane.";
    }
    curve.setAttribute("d", points.length ? "M"+points.join(" L") : "");
    if (topic === "Subspaces") {
      arrow.setAttribute("d", "M160 95 L"+(160+Math.max(-2,Math.min(2,t))*35)+" "+(95+Math.max(-2,Math.min(2,t))*35));
    } else if (["Inner products","Orthogonality","Norms"].includes(topic)) {
      arrow.setAttribute("d", "M160 95 L202 "+(95-Math.max(-2,Math.min(2,t))*42));
    } else if (["Matrices","Adjoints","State equations"].includes(topic)) {
      arrow.setAttribute("d", "M160 95 L"+(160+Math.max(-2,Math.min(2,1+t))*35)+" "+(95-Math.max(-2,Math.min(2,t))*35));
    } else if (topic !== "ODEs" && topic !== "Independence") {
      arrow.setAttribute("d", "M160 95 L"+(160+Math.max(-2,Math.min(2,t))*42)+" 95");
    } else arrow.setAttribute("d", "");
    output.textContent = description;
  }
  control.addEventListener("input", update);
  update();
  return el("section", { class: "visualization", "aria-label": topic + " interactive visualization" },
    el("div", { class: "viz-heading" }, el("strong", {}, "Explore the idea"), el("span", {}, topic)),
    svg, name, output);
}

function solutionBox(q, answer, mock) {
  const status = answer.status === "correct" ? "Correct conclusion" : answer.status === "wrong" ? "Incorrect conclusion" : "Skipped";
  const working = q.solution.split(/(?<=[.!?])\s+(?=[A-Z0-9∫√])/u).filter(Boolean);
  const steps = [["Key idea", q.hint],
    ...working.map((text,i) => ["Work it through · " + (i+1) + "/" + working.length, text]),
    ["Check the reasoning", q.proof]];
  answer.step = Math.max(0, Math.min(steps.length - 1, answer.step || 0));
  const feedback = el("div", { class: "feedback guided-solution" },
    el("strong", { class: !mock && answer.status === "correct" ? "success" : !mock ? "miss" : "" }, mock ? "Guided model solution" : status),
    el("div", { class: "step-indicator", "aria-live": "polite" }, steps.map((step,i) => el("span", { class: i <= answer.step || answer.showAll ? "step-dot active" : "step-dot" }, step[0]))),
    answer.showAll
      ? el("div", { class: "all-steps" }, ...steps.map(([title,text]) => el("section", {}, el("h3", {}, title), el("p", {}, text))))
      : el("section", {}, el("h3", {}, steps[answer.step][0]), el("p", {}, steps[answer.step][1])),
    el("div", { class: "actions" },
      button("← Previous step", "secondary", () => { answer.step=Math.max(0,answer.step-1); refresh("question-title"); }, { disabled: answer.step===0 }),
      button(answer.step===steps.length-1 ? "Steps complete" : "Next step →", "primary", () => { answer.step=Math.min(steps.length-1,answer.step+1); refresh("question-title"); }, { disabled: answer.step===steps.length-1 }),
      button(answer.showAll ? "Show one step at a time" : "Show all steps", "quiet", () => { answer.showAll=!answer.showAll; refresh("question-title"); })));
  feedback.append(el("p", { class: "muted" }, q.source));
  if (mock) {
    feedback.append(checkMark("My conclusion earned 10 points", answer.result, value => {
      answer.result = value;
      refresh("mark-result");
    }, "mark-result"));
  }
  feedback.append(checkMark(mock ? "My proof met the criterion and earned 10 points" : "My reasoning met the proof criterion", answer.proof, value => {
    answer.proof = value;
    refresh("mark-proof");
  }, "mark-proof"));
  return feedback;
}

function practiceQuestion(run, q, answer) {
  const locked = Boolean(answer.status);
  const options = el("fieldset", { class: "options" }, el("legend", {}, "Choose the conclusion"),
    ...run.order[q.id].map((index, i) => {
      const marked = answer.selected === index;
      const style = locked
        ? index === q.correct ? "option correct" : marked ? "option wrong" : "option"
        : "option";
      const choice = button("", style, () => {
        answer.selected = index;
        refresh("choice-" + index);
      }, { disabled: locked, "aria-pressed": String(marked), id: "choice-" + index });
      choice.replaceChildren(el("span", { class: "letter", "aria-hidden": "true" }, String.fromCharCode(65 + i)),
        el("span", {}, q.options[index]));
      return choice;
    }));
  const advance = () => {
    const next = run.ids.findIndex((id, index) => index > run.index && !run.responses[id]?.status);
    if (next >= 0) return goTo(run, next);
    const remaining = run.ids.findIndex(id => !run.responses[id]?.status);
    if (remaining >= 0) return goTo(run, remaining);
    run.finished = Date.now();
    showSummary(run);
  };
  const submit = status => {
    answer.status = status;
    notePractice(q.id, answer);
    refresh("next-button");
  };
  const actions = locked
    ? el("div", { class: "actions" },
      button(run.ids.every(id => run.responses[id]?.status) ? "View results" : "Next question", "primary", advance, { id: "next-button" }))
    : el("div", { class: "actions" },
      button("Check answer", "primary", () => submit(answer.selected === q.correct ? "correct" : "wrong"), { disabled: answer.selected === null }),
      button(answer.hint ? "Hint shown" : "Show hint", "secondary", () => {
        answer.hint = true;
        refresh("hint-text");
      }, { disabled: answer.hint }),
      button("Skip", "quiet", () => submit("skipped")));
  return [
    options, proofEditor(answer, locked, false),
    answer.hint ? el("div", { class: "hint", id: "hint-text", tabindex: "-1" }, el("strong", {}, "Hint"), el("p", {}, q.hint)) : null,
    locked ? solutionBox(q, answer, false) : null, actions
  ];
}

function submitMock(run) {
  const missing = run.ids.filter(id => !run.responses[id]?.text.trim()).length;
  if (missing) {
    const dialog = document.querySelector("#submit-dialog");
    const message = document.querySelector("#submit-message");
    message.textContent = missing + (missing === 1 ? " written answer is blank." : " written answers are blank.");
    dialog.returnValue = "";
    dialog.addEventListener("close", () => {
      if (dialog.returnValue === "submit") finishMock(run);
    }, { once: true });
    dialog.showModal();
    return;
  }
  finishMock(run);
}

function finishMock(run) {
  run.finished = Date.now();
  showSummary(run);
}

function mockQuestion(run, q, answer) {
  return [
    el("p", { class: "muted" }, "Show your working and justify your conclusion."),
    proofEditor(answer, Boolean(run.finished), true),
    run.finished ? solutionBox(q, answer, true) : null,
    el("div", { class: "actions" },
      run.index > 0 ? button("Previous question", "secondary", () => goTo(run, run.index - 1)) : null,
      run.index < run.ids.length - 1 ? button("Next question", "secondary", () => goTo(run, run.index + 1)) : null,
      run.finished
        ? button("View score", "primary", () => showSummary(run))
        : button("Submit mock", "primary", () => submitMock(run)))
  ];
}

function questionCard(run, mock) {
  const q = byId.get(run.ids[run.index]);
  const answer = responseFor(run, q.id);
  return el("article", { class: "question" },
    el("div", { class: "eyebrow" }, mock ? "Question " + (run.index + 1) + " · 20 points · " + difficultyNames[q.level] : difficultyNames[q.level] + " · " + q.family),
    el("h2", { id: "question-title", tabindex: "-1" }, mock ? examFamilies[run.index] : q.title),
    el("p", { class: "prompt" }, q.prompt),
    questionVisualization(q),
    ...(mock ? mockQuestion(run, q, answer) : practiceQuestion(run, q, answer)));
}

function summaryCard(run, mock) {
  const answers = run.ids.map(id => run.responses[id] || {});
  const correct = answers.filter(x => x.status === "correct").length;
  const proofs = answers.filter(x => x.proof).length;
  const score = 10 * (proofs + answers.filter(x => x.result).length);
  const content = mock
    ? "Self-assessed score: " + score + " / 100 · Time: " + timerText(run)
    : correct + " of " + answers.length + " correct conclusions · " + proofs + " proofs marked complete";
  return el("article", { class: "card" },
    el("h2", { id: "summary-title", tabindex: "-1" }, mock ? "Mock exam results" : "Practice results"),
    el("p", {}, content),
    mock ? el("p", { class: "muted" }, "Open each question to compare your answer with the worked solution and award points.") : null,
    el("ol", { class: "list" }, ...run.ids.map((id, index) => {
      const item = answers[index];
      const label = mock ? (10 * (Number(Boolean(item.result)) + Number(Boolean(item.proof)))) + " / 20"
        : item.status === "skipped" ? "Skipped" : item.status === "correct" ? "Correct" : "Incorrect";
      return el("li", {}, button((index + 1) + ". " + byId.get(id).title + " · " + label, "secondary", () => goTo(run, index)));
    })),
    el("div", { class: "actions" },
      button(mock ? "New mock exam" : state.active === "review" ? "Start another review" : "New practice round", "primary", () => {
        delete state.sessions[state.active];
        if (!mock) createRun(state.active);
        refresh("activity-title");
      }),
      state.active !== "review" && reviewIds().length
        ? button("Open review queue", "secondary", () => selectActivity("review")) : null));
}

function render() {
  renderNavigation();
  locationLabel.textContent = activities[state.active].name;
  const run = currentRun();
  const mock = state.active === "mock";
  if (state.active.startsWith("topic:") && !run) {
    const topic = state.active.slice(6);
    const heroActivity = activities[state.active];
    screen.replaceChildren(
      el("div", { class: "hero" }, el("div", {}, el("div", { class: "eyebrow" }, "Subject · " + topicIds(topic).length + " questions"),
        el("h1", { id: "activity-title", tabindex: "-1" }, heroActivity.name), el("p", {}, heroActivity.description)),
        el("div", { class: "hero-score" }, el("strong", {}, String(completedCount(topicIds(topic))) + " / " + topicIds(topic).length), el("span", {}, "Solved unaided"))),
      topicCatalog(topic));
    return;
  }
  if (!run) {
    screen.replaceChildren(hero(), startCard(state.active));
    return;
  }
  screen.replaceChildren(hero(), sessionBar(run, mock), run.summary ? summaryCard(run, mock) : questionCard(run, mock));
}

document.querySelector("#guide-button").addEventListener("click", () => document.querySelector("#guide").showModal());
if (!currentRun() && /^[1234]$/.test(state.active)) createRun(state.active);
refresh();
setInterval(() => {
  const timer = document.querySelector("#timer");
  if (timer && state.active === "mock") timer.textContent = " · " + timerText(currentRun());
}, 1000);
