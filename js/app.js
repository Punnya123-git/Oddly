let activeCategory = "all";
let visibleCount = 6;
let currentDiscoveries = discoveries.slice();
let surprisePool = [];
let mysteryPool = [];
let lastSurpriseId = null;
let lastMysteryId = null;
let currentSurprise = null;
let currentMystery = null;
let currentDoorPick = null;
let quizIndex = 0;
let thinkFastIndex = 0;
let currentAskQuestion = null;
let ratherIndex = Math.floor(Math.random() * ratherQuestions.length);

const savedAskStorageKey = "oddlySavedAskQuestionsV1";
const questionDayStorageKey = "oddlyQuestionDayAnswersV1";

const categoryColors = {
  wait: "category-wait-label",
  try: "category-try-label",
  see: "category-see-label",
  think: "category-think-label"
};

const categorySymbols = {
  wait: "✦",
  try: "✳",
  see: "◉",
  think: "?"
};

function createDiscoveryCard(discovery) {
  const saved = isFavorite(discovery.id);
  const revealContent = discovery.answer || discovery.reveal || discovery.experiment;
  const revealLabel = discovery.answer ? "Reveal the answer" : (revealContent ? "Show me how" : "See the odd bit");
  const hiddenDetails = `
    <div class="card-detail"><strong>${discovery.extraLabel}:</strong> ${discovery.detail}</div>
    ${discovery.prompt ? `<p class="card-prompt">${discovery.prompt}</p>` : ""}
    ${revealContent ? `<div class="card-answer">${revealContent}</div>` : ""}`;

  return `
    <article class="discovery-card">
      <div class="card-topline">
        <span class="card-category ${categoryColors[discovery.category]}">${categoryNames[discovery.category]}</span>
        <button class="favorite-button${saved ? " is-favorite" : ""}" type="button" data-id="${discovery.id}" aria-label="${saved ? "Remove" : "Save"} ${discovery.title} ${saved ? "from" : "to"} favourites" aria-pressed="${saved}">${saved ? "♥" : "♡"}</button>
      </div>
      <div class="card-illustration card-art-${discovery.category}" aria-hidden="true"><span>${categorySymbols[discovery.category]}</span></div>
      <h3>${discovery.title}</h3>
      <p class="card-description">${discovery.description}</p>
      <button class="text-link card-action" type="button" data-label="${revealLabel}" aria-expanded="false">${revealLabel} <span aria-hidden="true">⌄</span></button>
      <div class="card-reveal" hidden>${hiddenDetails}</div>
    </article>`;
}

function renderDiscoveryList(items, target) {
  if (!items.length) {
    target.innerHTML = '<div class="empty-state"><strong>Nothing hiding in this corner.</strong><p>Choose another door and keep exploring.</p></div>';
    return;
  }
  target.innerHTML = items.map(createDiscoveryCard).join("");
}

function getDailyIndex() {
  const today = new Date();
  return Math.floor(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) / 86400000);
}

function renderDailyFeature() {
  const todayIndex = getDailyIndex();
  const featuredDiscovery = discoveries[todayIndex % discoveries.length];
  const challenges = discoveries.filter(function (item) { return item.category === "try"; });
  const dailyChallenge = challenges[todayIndex % challenges.length];
  const dateText = new Date().toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });

  document.getElementById("daily-date").textContent = dateText;
  document.getElementById("daily-discovery").innerHTML = createDiscoveryCard(featuredDiscovery);
  document.getElementById("daily-challenge-title").textContent = dailyChallenge.title;
  document.getElementById("daily-challenge-prompt").textContent = dailyChallenge.description;
  document.getElementById("daily-challenge-hint").textContent = dailyChallenge.reveal || dailyChallenge.detail;
}

function updateResultsHeading() {
  const count = document.getElementById("results-count");
  const loadMore = document.getElementById("load-more-button");
  count.textContent = "Showing " + Math.min(visibleCount, currentDiscoveries.length) + " of " + currentDiscoveries.length + " oddities";
  loadMore.hidden = visibleCount >= currentDiscoveries.length;
}

function renderDiscoveries() {
  renderDiscoveryList(currentDiscoveries.slice(0, visibleCount), document.getElementById("discoveries-grid"));
  updateResultsHeading();
}

function selectCategory(category) {
  activeCategory = category;
  visibleCount = 6;
  currentDiscoveries = category === "all"
    ? discoveries.slice()
    : discoveries.filter(function (item) { return item.category === category; });

  document.querySelectorAll(".discovery-door[data-category]").forEach(function (door) {
    const selected = door.dataset.category === category;
    door.classList.toggle("selected", selected);
    door.setAttribute("aria-pressed", selected);
  });
  renderDiscoveries();
}

function shuffleDiscoveries() {
  for (let index = currentDiscoveries.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    const savedItem = currentDiscoveries[index];
    currentDiscoveries[index] = currentDiscoveries[randomIndex];
    currentDiscoveries[randomIndex] = savedItem;
  }
  const grid = document.getElementById("discoveries-grid");
  grid.classList.remove("shuffle-in");
  void grid.offsetWidth;
  grid.classList.add("shuffle-in");
  renderDiscoveries();
}

// Draw from a deck so a surprise does not repeat until the deck runs out.
function pickRandomDiscovery(pool, previousId) {
  if (pool.length === 0) {
    discoveries.forEach(function (item) { pool.push(item); });
  }

  let randomIndex = Math.floor(Math.random() * pool.length);
  if (pool.length > 1 && pool[randomIndex].id === previousId) {
    randomIndex = (randomIndex + 1) % pool.length;
  }
  return pool.splice(randomIndex, 1)[0];
}

function showSurprise() {
  currentSurprise = pickRandomDiscovery(surprisePool, lastSurpriseId);
  lastSurpriseId = currentSurprise.id;
  const result = document.getElementById("surprise-result");
  result.innerHTML = `
    <div class="result-heading"><p class="eyebrow">The universe picked this one</p><h2>A little surprise for you</h2></div>
    ${createDiscoveryCard(currentSurprise)}
    <button class="button button-outline result-again" id="next-surprise-button" type="button">One more surprise <span aria-hidden="true">↻</span></button>`;
  result.classList.remove("result-in");
  void result.offsetWidth;
  result.classList.add("result-in");
  result.scrollIntoView({ behavior: "smooth", block: "center" });
}

function openMysteryBox() {
  const box = document.getElementById("mystery-box");
  if (box.disabled) return;

  box.disabled = true;
  box.classList.remove("has-opened");
  box.classList.add("is-opening");

  window.setTimeout(function () {
    currentMystery = pickRandomDiscovery(mysteryPool, lastMysteryId);
    lastMysteryId = currentMystery.id;
    document.getElementById("mystery-result").innerHTML = `
      <div class="result-heading"><p class="eyebrow">You opened the Unknown Box</p><h2>Look what tumbled out.</h2></div>
      ${createDiscoveryCard(currentMystery)}`;
    document.getElementById("mystery-again-wrap").hidden = false;
    box.classList.remove("is-opening");
    box.classList.add("has-opened");
    box.disabled = false;
  }, 620);
}

function openDoor(door) {
  const category = door.dataset.category;
  door.classList.add("is-opening");
  door.disabled = true;

  window.setTimeout(function () {
    door.classList.remove("is-opening");
    door.disabled = false;

    if (category === "unknown") {
      document.getElementById("mystery-box").scrollIntoView({ behavior: "smooth", block: "center" });
      openMysteryBox();
      return;
    }

    selectCategory(category);
    showDoorPick();
    document.getElementById("door-reveal").scrollIntoView({ behavior: "smooth", block: "center" });
  }, 330);
}

function showDoorPick() {
  const availableItems = discoveries.filter(function (item) { return item.category === activeCategory; });
  const previousId = currentDoorPick ? currentDoorPick.id : null;
  const choices = availableItems.filter(function (item) { return item.id !== previousId; });
  const randomIndex = Math.floor(Math.random() * choices.length);
  currentDoorPick = choices[randomIndex] || availableItems[0];

  document.getElementById("door-reveal-eyebrow").textContent = categoryNames[activeCategory] + " door";
  document.getElementById("door-reveal-title").textContent = "A little something from this room.";
  document.getElementById("door-pick").innerHTML = createDiscoveryCard(currentDoorPick);
  document.getElementById("door-reveal").hidden = false;
}

function renderQuiz() {
  const quiz = quizQuestions[quizIndex % quizQuestions.length];
  document.getElementById("quiz-question").textContent = quiz.question;
  document.getElementById("quiz-feedback").textContent = "";
  document.getElementById("quiz-next").hidden = true;
  document.getElementById("quiz-options").innerHTML = quiz.options.map(function (option) {
    return `<button class="quiz-option" type="button" data-option="${option}">${option}</button>`;
  }).join("");
}

function checkQuizAnswer(button) {
  const quiz = quizQuestions[quizIndex % quizQuestions.length];
  const isCorrect = button.dataset.option === quiz.answer;
  const feedback = document.getElementById("quiz-feedback");

  document.querySelectorAll(".quiz-option").forEach(function (option) {
    option.disabled = true;
    if (option.dataset.option === quiz.answer) option.classList.add("correct");
  });
  if (isCorrect) {
    feedback.textContent = "That's it! " + quiz.explanation;
    feedback.classList.add("feedback-good");
  } else {
    button.classList.add("incorrect");
    feedback.textContent = "Not quite — it was " + quiz.answer + ". " + quiz.explanation;
    feedback.classList.remove("feedback-good");
  }
  document.getElementById("quiz-next").hidden = false;
}

function showThinkPrompt() {
  const challenges = discoveries.filter(function (item) { return item.category === "try"; });
  const challenge = challenges[thinkFastIndex % challenges.length];
  document.getElementById("think-fast-prompt").textContent = challenge.description;
  document.getElementById("think-fast-feedback").textContent = "";
  document.getElementById("think-fast-answer").value = "";
}

function findAskQuestionById(questionId) {
  for (let index = 0; index < askQuestions.length; index += 1) {
    if (askQuestions[index].id === questionId) return askQuestions[index];
  }
  return null;
}

function findMatchingAskQuestion(text) {
  const questionText = text.toLowerCase();
  for (let questionIndex = 0; questionIndex < askQuestions.length; questionIndex += 1) {
    const entry = askQuestions[questionIndex];
    for (let keywordIndex = 0; keywordIndex < entry.keywords.length; keywordIndex += 1) {
      if (questionText.includes(entry.keywords[keywordIndex])) return entry;
    }
  }
  return null;
}

function getSavedAskQuestionIds() {
  try {
    const savedIds = JSON.parse(localStorage.getItem(savedAskStorageKey) || "[]");
    return Array.isArray(savedIds) ? savedIds : [];
  } catch (error) {
    console.error("Could not read saved Ask Oddly questions.", error);
    return [];
  }
}

function saveAskQuestionIds(ids) {
  try {
    localStorage.setItem(savedAskStorageKey, JSON.stringify(ids));
    return true;
  } catch (error) {
    console.error("Could not save Ask Oddly questions.", error);
    return false;
  }
}

function renderAskSuggestions() {
  const suggestions = askQuestions.slice(0, 3);
  document.getElementById("ask-suggestion-list").innerHTML = suggestions.map(function (entry) {
    return `<button class="ask-suggestion-button ask-question-button" type="button" data-question-id="${entry.id}">${entry.question}</button>`;
  }).join("");
}

function renderAskAnswer(entry) {
  currentAskQuestion = entry;
  const isSaved = getSavedAskQuestionIds().includes(entry.id);
  const relatedQuestions = [];
  for (let index = 0; index < entry.related.length; index += 1) {
    const related = findAskQuestionById(entry.related[index]);
    if (related) relatedQuestions.push(related);
  }

  document.getElementById("ask-answer-card").innerHTML = `
    <p class="eyebrow">${entry.category}</p>
    <h3>${entry.question}</h3>
    <p>${entry.answer}</p>
    <div class="ask-answer-actions">
      <button class="button button-outline ask-save-button" type="button" data-question-id="${entry.id}" aria-pressed="${isSaved}">${isSaved ? "Remove saved question" : "Save this question"}</button>
    </div>
    <p class="ask-storage-feedback" id="ask-storage-feedback" aria-live="polite"></p>
    <div class="ask-related">
      <p>Curious about this too?</p>
      <div class="ask-related-list">${relatedQuestions.map(function (related) {
        return `<button class="ask-related-button ask-question-button" type="button" data-question-id="${related.id}">${related.question}</button>`;
      }).join("")}</div>
    </div>`;
}

function showAskNoMatch() {
  currentAskQuestion = null;
  const suggestions = askQuestions.slice(0, 3);
  document.getElementById("ask-answer-card").innerHTML = `
    <p class="eyebrow">Not in this little answer book</p>
    <h3>We don't have that answer yet.</h3>
    <p>Ask Oddly uses a small collection of written answers, not AI. Try one of these topics instead:</p>
    <div class="ask-related-list">${suggestions.map(function (entry) {
      return `<button class="ask-related-button ask-question-button" type="button" data-question-id="${entry.id}">${entry.question}</button>`;
    }).join("")}</div>`;
}

function renderSavedAskQuestions() {
  const savedIds = getSavedAskQuestionIds();
  const savedQuestions = askQuestions.filter(function (entry) { return savedIds.includes(entry.id); });
  const list = document.getElementById("saved-ask-list");

  if (savedQuestions.length === 0) {
    list.innerHTML = '<p class="saved-ask-empty">Save an answer you like and it will wait here for you.</p>';
    return;
  }

  list.innerHTML = savedQuestions.map(function (entry) {
    return `<div class="saved-ask-row">
      <button class="saved-ask-open ask-question-button" type="button" data-question-id="${entry.id}">${entry.question}</button>
      <button class="saved-ask-remove" type="button" data-remove-question-id="${entry.id}" aria-label="Remove ${entry.question} from saved questions">Remove</button>
    </div>`;
  }).join("");
}

function toggleSavedAskQuestion(questionId) {
  const savedIds = getSavedAskQuestionIds();
  const alreadySaved = savedIds.includes(questionId);
  const updatedIds = alreadySaved
    ? savedIds.filter(function (id) { return id !== questionId; })
    : savedIds.concat(questionId);

  if (!saveAskQuestionIds(updatedIds)) {
    const feedback = document.getElementById("ask-storage-feedback");
    if (feedback) feedback.textContent = "This browser could not save the question. Check its storage settings.";
    return;
  }
  renderSavedAskQuestions();
  if (currentAskQuestion) renderAskAnswer(currentAskQuestion);
}

function getQuestionDayKey() {
  const today = new Date();
  const month = today.getMonth() + 1;
  const day = today.getDate();
  return today.getFullYear() + "-" + (month < 10 ? "0" : "") + month + "-" + (day < 10 ? "0" : "") + day;
}

function getQuestionDayAnswers() {
  try {
    const answers = JSON.parse(localStorage.getItem(questionDayStorageKey) || "{}");
    return answers && typeof answers === "object" && !Array.isArray(answers) ? answers : {};
  } catch (error) {
    console.error("Could not read Question of the Day answers.", error);
    return {};
  }
}

function saveQuestionDayAnswers(answers) {
  try {
    localStorage.setItem(questionDayStorageKey, JSON.stringify(answers));
    return true;
  } catch (error) {
    console.error("Could not save the Question of the Day answer.", error);
    return false;
  }
}

function renderAnswerHistory(answers) {
  const history = document.getElementById("answer-history");
  const savedDates = Object.keys(answers).sort().reverse();
  history.textContent = "";

  let answerCount = 0;
  for (let index = 0; index < savedDates.length; index += 1) {
    const entry = answers[savedDates[index]];
    if (!entry || typeof entry.answer !== "string") continue;

    const card = document.createElement("article");
    const date = document.createElement("strong");
    const question = document.createElement("p");
    const answer = document.createElement("p");
    card.className = "answer-history-entry";
    date.textContent = savedDates[index];
    question.textContent = entry.question;
    answer.textContent = entry.answer;
    card.appendChild(date);
    card.appendChild(question);
    card.appendChild(answer);
    history.appendChild(card);
    answerCount += 1;
  }

  if (answerCount === 0) {
    history.innerHTML = '<p class="saved-ask-empty">Your saved answers will appear here.</p>';
  }
}

function renderQuestionOfDay() {
  const todayIndex = getDailyIndex() % questionOfDayQuestions.length;
  const todayKey = getQuestionDayKey();
  const answers = getQuestionDayAnswers();
  const savedAnswer = answers[todayKey] && typeof answers[todayKey].answer === "string"
    ? answers[todayKey].answer
    : "";

  document.getElementById("question-day-date").textContent = new Date().toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
  document.getElementById("question-day-text").textContent = questionOfDayQuestions[todayIndex];
  document.getElementById("question-day-answer").value = savedAnswer;
  document.getElementById("question-day-feedback").textContent = savedAnswer ? "Your answer is saved for today." : "";
  renderAnswerHistory(answers);
}

function renderRatherQuestion() {
  const entry = ratherQuestions[ratherIndex];
  document.getElementById("rather-choice-a").textContent = entry.choices[0];
  document.getElementById("rather-choice-b").textContent = entry.choices[1];
  document.getElementById("rather-feedback").textContent = "";
  document.querySelectorAll(".rather-choice-button").forEach(function (button) {
    button.disabled = false;
    button.classList.remove("selected");
    button.setAttribute("aria-pressed", "false");
  });
}

function chooseRatherOption(button) {
  if (button.disabled) return;
  const entry = ratherQuestions[ratherIndex];
  const selectedChoice = button.dataset.choice;

  document.querySelectorAll(".rather-choice-button").forEach(function (choiceButton) {
    choiceButton.disabled = true;
    const selected = choiceButton === button;
    choiceButton.classList.toggle("selected", selected);
    choiceButton.setAttribute("aria-pressed", selected);
  });
  document.getElementById("rather-feedback").textContent = entry.responses[selectedChoice === "a" ? 0 : 1];
}

function updateNavigation() {
  const currentSection = window.location.hash || "#home";
  document.querySelectorAll(".nav-link").forEach(function (link) {
    link.classList.toggle("active", link.getAttribute("href") === currentSection);
  });
}

function refreshDiscoveryViews() {
  renderDailyFeature();
  renderDiscoveries();
  renderFavorites();
  if (currentSurprise) showSurpriseCardAgain();
  if (currentMystery) renderMysteryCardAgain();
  if (currentDoorPick) document.getElementById("door-pick").innerHTML = createDiscoveryCard(currentDoorPick);
}

function showSurpriseCardAgain() {
  const result = document.getElementById("surprise-result");
  result.innerHTML = `
    <div class="result-heading"><p class="eyebrow">The universe picked this one</p><h2>A little surprise for you</h2></div>
    ${createDiscoveryCard(currentSurprise)}
    <button class="button button-outline result-again" id="next-surprise-button" type="button">One more surprise <span aria-hidden="true">↻</span></button>`;
}

function renderMysteryCardAgain() {
  document.getElementById("mystery-result").innerHTML = `
    <div class="result-heading"><p class="eyebrow">You opened the Unknown Box</p><h2>Look what tumbled out.</h2></div>
    ${createDiscoveryCard(currentMystery)}`;
}

document.addEventListener("DOMContentLoaded", function () {
  renderDailyFeature();
  selectCategory("all");
  updateFavoriteCount();
  updateNavigation();
  renderAskSuggestions();
  renderSavedAskQuestions();
  renderQuestionOfDay();
  renderRatherQuestion();

  document.querySelectorAll(".discovery-door").forEach(function (door) {
    door.setAttribute("aria-pressed", "false");
    door.addEventListener("click", function () { openDoor(door); });
  });

  document.getElementById("show-all-button").addEventListener("click", function () {
    currentDoorPick = null;
    document.getElementById("door-reveal").hidden = true;
    selectCategory("all");
  });
  document.getElementById("shuffle-button").addEventListener("click", shuffleDiscoveries);
  document.getElementById("surprise-button").addEventListener("click", showSurprise);
  document.getElementById("mystery-box").addEventListener("click", openMysteryBox);
  document.getElementById("another-box-button").addEventListener("click", openMysteryBox);
  document.getElementById("door-next-button").addEventListener("click", showDoorPick);

  document.getElementById("load-more-button").addEventListener("click", function () {
    visibleCount += 6;
    renderDiscoveries();
  });

  document.getElementById("daily-challenge-button").addEventListener("click", function () {
    const hint = document.getElementById("daily-challenge-hint");
    const expanded = this.getAttribute("aria-expanded") === "true";
    this.setAttribute("aria-expanded", !expanded);
    this.innerHTML = (expanded ? "Give me a hint" : "Hide the hint") + ' <span aria-hidden="true">↗</span>';
    hint.hidden = expanded;
  });

  document.getElementById("ask-form").addEventListener("submit", function (event) {
    event.preventDefault();
    const input = document.getElementById("ask-input");
    const questionText = input.value.trim();
    if (!questionText) {
      input.focus();
      document.getElementById("ask-answer-card").innerHTML = '<p class="eyebrow">A question to get started</p><h3>Type a few words first.</h3><p>Try one of the suggestions, or ask about science, nature, psychology, technology, or an everyday mystery.</p>';
      currentAskQuestion = null;
      return;
    }

    const match = findMatchingAskQuestion(questionText);
    if (match) renderAskAnswer(match);
    else showAskNoMatch();
  });

  document.getElementById("ask-random-button").addEventListener("click", function () {
    const randomIndex = Math.floor(Math.random() * askQuestions.length);
    const entry = askQuestions[randomIndex];
    document.getElementById("ask-input").value = entry.question;
    renderAskAnswer(entry);
  });

  document.getElementById("question-day-form").addEventListener("submit", function (event) {
    event.preventDefault();
    const input = document.getElementById("question-day-answer");
    const answer = input.value.trim();
    const feedback = document.getElementById("question-day-feedback");
    if (!answer) {
      feedback.textContent = "Add a few words before saving your answer.";
      input.focus();
      return;
    }

    const answers = getQuestionDayAnswers();
    const todayKey = getQuestionDayKey();
    answers[todayKey] = {
      question: document.getElementById("question-day-text").textContent,
      answer: answer
    };
    if (saveQuestionDayAnswers(answers)) {
      feedback.textContent = "Saved for today. Come back to see what you were thinking.";
      renderAnswerHistory(answers);
    } else {
      feedback.textContent = "This browser could not save your answer. Check its storage settings.";
    }
  });

  document.getElementById("answer-history-toggle").addEventListener("click", function () {
    const history = document.getElementById("answer-history");
    const isExpanded = this.getAttribute("aria-expanded") === "true";
    history.hidden = isExpanded;
    this.setAttribute("aria-expanded", !isExpanded);
    this.innerHTML = (isExpanded ? "Show previous answers" : "Hide previous answers") + ' <span aria-hidden="true">⌄</span>';
  });

  document.getElementById("rather-next-button").addEventListener("click", function () {
    ratherIndex = (ratherIndex + 1) % ratherQuestions.length;
    renderRatherQuestion();
  });

  document.getElementById("quiz-next").addEventListener("click", function () {
    quizIndex += 1;
    renderQuiz();
  });
  renderQuiz();

  document.getElementById("think-fast-form").addEventListener("submit", function (event) {
    event.preventDefault();
    const answer = document.getElementById("think-fast-answer").value.trim();
    const feedback = document.getElementById("think-fast-feedback");
    if (!answer) {
      feedback.textContent = "Pop your first idea in the box above.";
      feedback.classList.remove("feedback-good");
      return;
    }
    const challenges = discoveries.filter(function (item) { return item.category === "try"; });
    const challenge = challenges[thinkFastIndex % challenges.length];
    feedback.textContent = "That's a wonderfully odd idea: “" + answer + ".” " + (challenge.reveal || challenge.detail);
    feedback.classList.add("feedback-good");
  });

  document.getElementById("think-fast-next").addEventListener("click", function () {
    thinkFastIndex += 1;
    showThinkPrompt();
  });
  showThinkPrompt();

  document.getElementById("hidden-scene").addEventListener("click", function (event) {
    const sceneItem = event.target.closest(".scene-item");
    if (!sceneItem) return;
    const feedback = document.getElementById("hidden-feedback");
    if (sceneItem.dataset.hiddenTarget === "true") {
      sceneItem.classList.add("found");
      feedback.textContent = "You found the little moon! The nook was hiding a night-sky secret.";
      feedback.classList.add("feedback-good");
    } else {
      feedback.textContent = "Not this one. Keep looking around the nook!";
      feedback.classList.remove("feedback-good");
    }
  });

  document.getElementById("hidden-reset").addEventListener("click", function () {
    document.querySelector(".scene-target").classList.remove("found");
    const feedback = document.getElementById("hidden-feedback");
    feedback.textContent = "Tap something in the scene to look closer.";
    feedback.classList.remove("feedback-good");
  });

  document.addEventListener("click", function (event) {
    const revealButton = event.target.closest(".card-action");
    const answerButton = event.target.closest(".quiz-option");
    const surpriseAgain = event.target.closest("#next-surprise-button");
    const askQuestionButton = event.target.closest(".ask-question-button");
    const saveAskButton = event.target.closest(".ask-save-button");
    const removeAskButton = event.target.closest(".saved-ask-remove");
    const ratherChoiceButton = event.target.closest(".rather-choice-button");

    if (askQuestionButton) {
      const entry = findAskQuestionById(Number(askQuestionButton.dataset.questionId));
      if (entry) {
        document.getElementById("ask-input").value = entry.question;
        renderAskAnswer(entry);
      }
    }
    if (saveAskButton) toggleSavedAskQuestion(Number(saveAskButton.dataset.questionId));
    if (removeAskButton) toggleSavedAskQuestion(Number(removeAskButton.dataset.removeQuestionId));
    if (ratherChoiceButton) chooseRatherOption(ratherChoiceButton);

    if (revealButton) {
      const card = revealButton.closest(".discovery-card");
      const reveal = card.querySelector(".card-reveal");
      const isExpanded = revealButton.getAttribute("aria-expanded") === "true";
      revealButton.setAttribute("aria-expanded", !isExpanded);
      revealButton.innerHTML = (isExpanded ? revealButton.dataset.label : "Hide this bit") + ' <span aria-hidden="true">⌄</span>';
      card.classList.toggle("is-revealed", !isExpanded);
      reveal.hidden = isExpanded;
    }
    if (answerButton) checkQuizAnswer(answerButton);
    if (surpriseAgain) showSurprise();
  });

  window.addEventListener("hashchange", updateNavigation);
});
