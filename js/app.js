let activeCategory = "all";
let visibleCount = 6;
let currentDiscoveries = discoveries.slice();
let surprisePool = [];
let lastSurpriseId = null;
let currentSurprise = null;
let currentCategoryPick = null;
let currentAskQuestion = null;
let ratherIndex = Math.floor(Math.random() * ratherQuestions.length);
let ticTacToeBoard = Array(9).fill("");
let playerMark = "X";
let computerMark = "O";
let computerTurn = false;
let ticTacToeOver = false;
let ticTacToeTimer = null;
let rpsUserScore = 0;
let rpsComputerScore = 0;
let memoryCards = [];
let memoryFirstCard = null;
let memorySecondCard = null;
let memoryMoves = 0;
let memoryPairs = 0;
let memoryLocked = false;
let memoryTimer = null;
let bubbleField = null;
let breathTimer = null;
let breathPhase = "inhale";
let breathSeconds = 4;
let breathSessionLeft = 0;
let breathSessionLimit = 0;
let breathIsActive = false;
let breathIsPaused = false;
let doodleCanvas = null;
let doodleContext = null;
let doodleColor = "#7658b9";
let doodlePixelRatio = 1;
let doodleIsDrawing = false;
let previousDoodlePoint = null;
let game2048Board = [];
let game2048Score = 0;
let game2048Best = 0;
let game2048Over = false;
let game2048PointerStart = null;

const savedAskStorageKey = "oddlySavedAskQuestionsV1";
const questionDayStorageKey = "oddlyQuestionDayAnswersV1";
const game2048BestStorageKey = "oddly2048BestV1";
const memorySymbols = ["✦", "☾", "✿", "☀", "◆", "♫"];
const ticTacToeWinningLines = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6]
];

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

  document.querySelectorAll(".category-choice[data-category]").forEach(function (choice) {
    const selected = choice.dataset.category === category;
    choice.classList.toggle("selected", selected);
    choice.setAttribute("aria-pressed", selected);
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
    <div class="result-heading"><p class="eyebrow">A small unexpected detour</p><h2>Here's a little something.</h2></div>
    ${createDiscoveryCard(currentSurprise)}
    <button class="button button-outline result-again" id="next-surprise-button" type="button">Another little surprise <span aria-hidden="true">↻</span></button>`;
  result.classList.remove("result-in");
  void result.offsetWidth;
  result.classList.add("result-in");
  result.scrollIntoView({ behavior: "smooth", block: "center" });
}

function openCategoryChoice(choice) {
  const category = choice.dataset.category;
  choice.classList.add("is-opening");
  choice.disabled = true;

  window.setTimeout(function () {
    choice.classList.remove("is-opening");
    choice.disabled = false;

    selectCategory(category);
    showCategoryPick();
    document.getElementById("category-reveal").scrollIntoView({ behavior: "smooth", block: "center" });
  }, 330);
}

function showCategoryPick() {
  const availableItems = discoveries.filter(function (item) { return item.category === activeCategory; });
  const previousId = currentCategoryPick ? currentCategoryPick.id : null;
  const choices = availableItems.filter(function (item) { return item.id !== previousId; });
  const randomIndex = Math.floor(Math.random() * choices.length);
  currentCategoryPick = choices[randomIndex] || availableItems[0];

  document.getElementById("category-reveal-eyebrow").textContent = categoryNames[activeCategory];
  document.getElementById("category-reveal-title").textContent = "A little something to explore.";
  document.getElementById("category-pick").innerHTML = createDiscoveryCard(currentCategoryPick);
  document.getElementById("category-reveal").hidden = false;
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

function findTicTacToeWinner() {
  for (let index = 0; index < ticTacToeWinningLines.length; index += 1) {
    const line = ticTacToeWinningLines[index];
    if (ticTacToeBoard[line[0]] && ticTacToeBoard[line[0]] === ticTacToeBoard[line[1]] && ticTacToeBoard[line[1]] === ticTacToeBoard[line[2]]) {
      return { mark: ticTacToeBoard[line[0]], cells: line };
    }
  }
  return null;
}

function renderTicTacToe() {
  const cells = document.querySelectorAll(".ttt-cell");
  const winner = findTicTacToeWinner();
  cells.forEach(function (cell, index) {
    cell.textContent = ticTacToeBoard[index];
    cell.disabled = ticTacToeOver || computerTurn || ticTacToeBoard[index] !== "";
    cell.classList.toggle("ttt-x", ticTacToeBoard[index] === "X");
    cell.classList.toggle("ttt-o", ticTacToeBoard[index] === "O");
    cell.classList.toggle("ttt-winner", winner && winner.cells.includes(index));
    cell.setAttribute("aria-label", "Square " + (index + 1) + (ticTacToeBoard[index] ? ", " + ticTacToeBoard[index] : ", empty"));
  });
}

function finishTicTacToe() {
  const winner = findTicTacToeWinner();
  const status = document.getElementById("ttt-status");
  if (winner) {
    ticTacToeOver = true;
    status.textContent = winner.mark === playerMark ? "You got three in a row. You win!" : "The computer got three in a row this time.";
  } else if (ticTacToeBoard.every(function (mark) { return mark !== ""; })) {
    ticTacToeOver = true;
    status.textContent = "It's a draw! Nicely played.";
  } else {
    return false;
  }
  renderTicTacToe();
  return true;
}

function takeComputerTurn() {
  const emptyCells = [];
  ticTacToeBoard.forEach(function (mark, index) {
    if (mark === "") emptyCells.push(index);
  });
  if (emptyCells.length === 0 || ticTacToeOver) return;

  const randomIndex = Math.floor(Math.random() * emptyCells.length);
  ticTacToeBoard[emptyCells[randomIndex]] = computerMark;
  computerTurn = false;

  if (!finishTicTacToe()) {
    document.getElementById("ttt-status").textContent = "Your turn — choose a square.";
    renderTicTacToe();
  }
}

function playTicTacToeCell(cell) {
  const cellIndex = Number(cell.dataset.cell);
  if (ticTacToeOver || computerTurn || ticTacToeBoard[cellIndex] !== "") return;

  ticTacToeBoard[cellIndex] = playerMark;
  if (finishTicTacToe()) return;

  computerTurn = true;
  document.getElementById("ttt-status").textContent = "The computer is thinking...";
  renderTicTacToe();
  ticTacToeTimer = window.setTimeout(takeComputerTurn, 420);
}

function restartTicTacToe() {
  window.clearTimeout(ticTacToeTimer);
  ticTacToeBoard = Array(9).fill("");
  computerMark = playerMark === "X" ? "O" : "X";
  ticTacToeOver = false;
  computerTurn = playerMark === "O";
  document.getElementById("ttt-status").textContent = computerTurn ? "The computer starts as X." : "Your turn — choose a square.";
  renderTicTacToe();
  if (computerTurn) ticTacToeTimer = window.setTimeout(takeComputerTurn, 420);
}

function playRockPaperScissors(playerChoice) {
  const choices = ["rock", "paper", "scissors"];
  const computerChoice = choices[Math.floor(Math.random() * choices.length)];
  const status = document.getElementById("rps-status");
  const beats = { rock: "scissors", paper: "rock", scissors: "paper" };

  document.getElementById("rps-round").textContent = "You: " + playerChoice + "  ·  Computer: " + computerChoice;
  if (playerChoice === computerChoice) {
    status.textContent = "A tie! Have another go.";
  } else if (beats[playerChoice] === computerChoice) {
    rpsUserScore += 1;
    status.textContent = "You win this round!";
  } else {
    rpsComputerScore += 1;
    status.textContent = "Computer wins this round!";
  }
  document.getElementById("rps-user-score").textContent = rpsUserScore;
  document.getElementById("rps-computer-score").textContent = rpsComputerScore;
}

function resetRockPaperScissors() {
  rpsUserScore = 0;
  rpsComputerScore = 0;
  document.getElementById("rps-user-score").textContent = "0";
  document.getElementById("rps-computer-score").textContent = "0";
  document.getElementById("rps-status").textContent = "Make your first move!";
  document.getElementById("rps-round").textContent = "You: —  ·  Computer: —";
}

function shuffleMemoryCards(cards) {
  for (let index = cards.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    const savedCard = cards[index];
    cards[index] = cards[randomIndex];
    cards[randomIndex] = savedCard;
  }
  return cards;
}

function renderMemoryCards() {
  const board = document.getElementById("memory-board");
  board.innerHTML = memoryCards.map(function (card, index) {
    const visible = card.flipped || card.matched;
    return `<button class="memory-card${card.matched ? " matched" : ""}${card.flipped ? " flipped" : ""}" type="button" data-memory-index="${index}" aria-label="${visible ? card.symbol : "Hidden card"}"${card.matched || memoryLocked ? " disabled" : ""}>${visible ? card.symbol : "?"}</button>`;
  }).join("");
  document.getElementById("memory-moves").textContent = memoryMoves;
  document.getElementById("memory-pairs").textContent = memoryPairs + " / " + memorySymbols.length;
}

function renderSudokuBoard() {
  const board = document.getElementById("sudoku-board");
  let cells = "";

  for (let row = 0; row < 9; row += 1) {
    for (let column = 0; column < 9; column += 1) {
      const value = sudokuPuzzle[row][column];
      const boxClass = (column === 2 || column === 5 ? " box-right" : "")
        + (row === 2 || row === 5 ? " box-bottom" : "");
      const clueClass = value ? " is-given" : "";
      const label = "Row " + (row + 1) + ", column " + (column + 1)
        + (value ? ", fixed " + value : ", empty");
      cells += `<input class="sudoku-cell${clueClass}${boxClass}" type="text" inputmode="numeric" maxlength="1" autocomplete="off" aria-label="${label}" data-row="${row}" data-column="${column}" value="${value || ""}"${value ? " readonly" : ""}>`;
    }
  }
  board.innerHTML = cells;
  updateSudokuConflicts();
}

function getSudokuBoard() {
  const inputs = document.querySelectorAll(".sudoku-cell");
  const board = [];
  for (let row = 0; row < 9; row += 1) {
    const boardRow = [];
    for (let column = 0; column < 9; column += 1) {
      boardRow.push(Number(inputs[row * 9 + column].value) || 0);
    }
    board.push(boardRow);
  }
  return board;
}

function addSudokuGroupConflicts(board, positions, conflicts) {
  const seenValues = {};
  positions.forEach(function (position) {
    const value = board[position.row][position.column];
    if (!value) return;
    if (!seenValues[value]) seenValues[value] = [];
    seenValues[value].push(position.row * 9 + position.column);
  });

  Object.keys(seenValues).forEach(function (value) {
    if (seenValues[value].length > 1) {
      seenValues[value].forEach(function (cellIndex) {
        conflicts.add(cellIndex);
      });
    }
  });
}

function findSudokuConflicts(board) {
  const conflicts = new Set();
  for (let group = 0; group < 9; group += 1) {
    const rowPositions = [];
    const columnPositions = [];
    for (let cell = 0; cell < 9; cell += 1) {
      rowPositions.push({ row: group, column: cell });
      columnPositions.push({ row: cell, column: group });
    }
    addSudokuGroupConflicts(board, rowPositions, conflicts);
    addSudokuGroupConflicts(board, columnPositions, conflicts);
  }

  for (let boxRow = 0; boxRow < 9; boxRow += 3) {
    for (let boxColumn = 0; boxColumn < 9; boxColumn += 3) {
      const boxPositions = [];
      for (let row = boxRow; row < boxRow + 3; row += 1) {
        for (let column = boxColumn; column < boxColumn + 3; column += 1) {
          boxPositions.push({ row: row, column: column });
        }
      }
      addSudokuGroupConflicts(board, boxPositions, conflicts);
    }
  }
  return conflicts;
}

function updateSudokuConflicts() {
  const conflicts = findSudokuConflicts(getSudokuBoard());
  document.querySelectorAll(".sudoku-cell").forEach(function (cell, index) {
    cell.classList.toggle("is-conflict", conflicts.has(index));
    cell.setAttribute("aria-invalid", conflicts.has(index));
  });
  return conflicts;
}

function setSudokuStatus(message, type) {
  const status = document.getElementById("sudoku-status");
  status.textContent = message;
  status.classList.toggle("is-error", type === "error");
  status.classList.toggle("is-success", type === "success");
}

function isValidSudokuMove(board, row, column, value) {
  for (let index = 0; index < 9; index += 1) {
    if (board[row][index] === value || board[index][column] === value) return false;
  }

  const firstBoxRow = Math.floor(row / 3) * 3;
  const firstBoxColumn = Math.floor(column / 3) * 3;
  for (let boxRow = firstBoxRow; boxRow < firstBoxRow + 3; boxRow += 1) {
    for (let boxColumn = firstBoxColumn; boxColumn < firstBoxColumn + 3; boxColumn += 1) {
      if (board[boxRow][boxColumn] === value) return false;
    }
  }
  return true;
}

function findEmptySudokuCell(board) {
  for (let row = 0; row < 9; row += 1) {
    for (let column = 0; column < 9; column += 1) {
      if (board[row][column] === 0) return { row: row, column: column };
    }
  }
  return null;
}

// Try each allowed number, then back up when a later cell has no valid choice.
function solveSudoku(board) {
  const emptyCell = findEmptySudokuCell(board);
  if (!emptyCell) return true;

  for (let number = 1; number <= 9; number += 1) {
    if (isValidSudokuMove(board, emptyCell.row, emptyCell.column, number)) {
      board[emptyCell.row][emptyCell.column] = number;
      if (solveSudoku(board)) return true;
      board[emptyCell.row][emptyCell.column] = 0;
    }
  }
  return false;
}

function setSudokuCells(board) {
  document.querySelectorAll(".sudoku-cell").forEach(function (cell) {
    const row = Number(cell.dataset.row);
    const column = Number(cell.dataset.column);
    cell.value = board[row][column] || "";
  });
  updateSudokuConflicts();
}

function checkSudoku() {
  const conflicts = updateSudokuConflicts();
  if (conflicts.size) {
    setSudokuStatus("Some numbers repeat in a row, column, or box. Check the highlighted cells.", "error");
    return;
  }
  if (getSudokuBoard().some(function (row) { return row.includes(0); })) {
    setSudokuStatus("No conflicts so far. A few cells are still empty.", "");
    return;
  }
  setSudokuStatus("Puzzle complete — every row, column, and box is correct. Nice work!", "success");
}

function giveSudokuHint() {
  const conflicts = updateSudokuConflicts();
  if (conflicts.size) {
    setSudokuStatus("Fix the highlighted duplicates before asking for a hint.", "error");
    return;
  }

  const board = getSudokuBoard();
  if (!solveSudoku(board)) {
    setSudokuStatus("These entries don't lead to a solution. Clear them or restart the puzzle.", "error");
    return;
  }

  const emptyCell = findEmptySudokuCell(getSudokuBoard());
  if (!emptyCell) {
    checkSudoku();
    return;
  }
  document.querySelector('.sudoku-cell[data-row="' + emptyCell.row + '"][data-column="' + emptyCell.column + '"]').value =
    board[emptyCell.row][emptyCell.column];
  updateSudokuConflicts();
  setSudokuStatus("One hint added. Keep going whenever you're ready.", "success");
}

function solveCurrentSudoku() {
  const conflicts = updateSudokuConflicts();
  if (conflicts.size) {
    setSudokuStatus("Fix the highlighted duplicates before solving.", "error");
    return;
  }

  const board = getSudokuBoard();
  if (!solveSudoku(board)) {
    setSudokuStatus("These entries don't lead to a solution. Clear them or restart the puzzle.", "error");
    return;
  }
  setSudokuCells(board);
  setSudokuStatus("Solved. Every row, column, and box now follows the rules.", "success");
}

function clearSudokuEntries() {
  document.querySelectorAll(".sudoku-cell:not(.is-given)").forEach(function (cell) {
    cell.value = "";
  });
  updateSudokuConflicts();
  setSudokuStatus("Your entries are clear. The original clues are still here.", "");
}

function restartSudoku() {
  renderSudokuBoard();
  setSudokuStatus("Puzzle restarted. Add a number or ask for a hint.", "");
}

function create2048Grid() {
  return Array.from({ length: 4 }, function () { return Array(4).fill(0); });
}

function add2048Tile() {
  const emptyCells = [];
  game2048Board.forEach(function (row, rowIndex) {
    row.forEach(function (value, columnIndex) {
      if (value === 0) emptyCells.push({ row: rowIndex, column: columnIndex });
    });
  });
  if (!emptyCells.length) return;

  const position = emptyCells[Math.floor(Math.random() * emptyCells.length)];
  game2048Board[position.row][position.column] = Math.random() < 0.9 ? 2 : 4;
}

function read2048BestScore() {
  try {
    return Number(localStorage.getItem(game2048BestStorageKey)) || 0;
  } catch (error) {
    console.error("Could not read the 2048 best score.", error);
    return 0;
  }
}

function update2048Score() {
  document.getElementById("game2048-score").textContent = game2048Score;
  if (game2048Score > game2048Best) {
    game2048Best = game2048Score;
    try {
      localStorage.setItem(game2048BestStorageKey, game2048Best);
    } catch (error) {
      console.error("Could not save the 2048 best score.", error);
    }
  }
  document.getElementById("game2048-best").textContent = game2048Best;
}

function render2048Board(animate) {
  const board = document.getElementById("game2048-board");
  board.classList.remove("is-moving");
  board.innerHTML = game2048Board.map(function (row) {
    return row.map(function (value) {
      return `<div class="game2048-tile${value ? "" : " tile-empty"}" data-value="${value}" role="gridcell" aria-label="${value || "Empty"}">${value || ""}</div>`;
    }).join("");
  }).join("");

  if (animate) {
    void board.offsetWidth;
    board.classList.add("is-moving");
  }
  update2048Score();
}

function restart2048Game() {
  game2048Board = create2048Grid();
  game2048Score = 0;
  game2048Best = read2048BestScore();
  game2048Over = false;
  add2048Tile();
  add2048Tile();
  document.getElementById("game2048-status").textContent = "Use an arrow key or swipe to begin.";
  render2048Board(false);
}

function get2048Line(direction, lineNumber) {
  const positions = [];
  for (let step = 0; step < 4; step += 1) {
    if (direction === "left") positions.push({ row: lineNumber, column: step });
    if (direction === "right") positions.push({ row: lineNumber, column: 3 - step });
    if (direction === "up") positions.push({ row: step, column: lineNumber });
    if (direction === "down") positions.push({ row: 3 - step, column: lineNumber });
  }
  return positions;
}

function is2048GameOver() {
  for (let row = 0; row < 4; row += 1) {
    for (let column = 0; column < 4; column += 1) {
      const value = game2048Board[row][column];
      if (value === 0) return false;
      if (column < 3 && value === game2048Board[row][column + 1]) return false;
      if (row < 3 && value === game2048Board[row + 1][column]) return false;
    }
  }
  return true;
}

function move2048(direction) {
  if (game2048Over) return;
  let boardChanged = false;

  for (let lineNumber = 0; lineNumber < 4; lineNumber += 1) {
    const positions = get2048Line(direction, lineNumber);
    const oldValues = positions.map(function (position) {
      return game2048Board[position.row][position.column];
    });
    const newValues = oldValues.filter(function (value) { return value !== 0; });

    for (let index = 0; index < newValues.length - 1; index += 1) {
      if (newValues[index] === newValues[index + 1]) {
        newValues[index] *= 2;
        game2048Score += newValues[index];
        newValues.splice(index + 1, 1);
      }
    }
    while (newValues.length < 4) newValues.push(0);

    positions.forEach(function (position, index) {
      if (oldValues[index] !== newValues[index]) boardChanged = true;
      game2048Board[position.row][position.column] = newValues[index];
    });
  }

  if (!boardChanged) {
    if (is2048GameOver()) {
      game2048Over = true;
      document.getElementById("game2048-status").textContent = "No moves left. Restart whenever you'd like another round.";
    }
    return;
  }
  add2048Tile();
  game2048Over = is2048GameOver();
  render2048Board(true);
  document.getElementById("game2048-status").textContent = game2048Over
    ? "No moves left. Restart whenever you'd like another round."
    : "Nice move. Keep sliding matching tiles together.";
}

function handle2048Keydown(event) {
  const directions = {
    ArrowLeft: "left",
    ArrowRight: "right",
    ArrowUp: "up",
    ArrowDown: "down"
  };
  const direction = directions[event.key];
  if (!direction || event.target.closest("input, textarea, select, button, a")) return;
  event.preventDefault();
  move2048(direction);
}

function handle2048PointerDown(event) {
  document.getElementById("game2048-board").focus();
  game2048PointerStart = { x: event.clientX, y: event.clientY };
}

function handle2048PointerUp(event) {
  if (!game2048PointerStart) return;
  const changeX = event.clientX - game2048PointerStart.x;
  const changeY = event.clientY - game2048PointerStart.y;
  game2048PointerStart = null;
  if (Math.max(Math.abs(changeX), Math.abs(changeY)) < 28) return;

  if (Math.abs(changeX) > Math.abs(changeY)) {
    move2048(changeX > 0 ? "right" : "left");
  } else {
    move2048(changeY > 0 ? "down" : "up");
  }
}

function addBubble() {
  const bubble = document.createElement("button");
  const size = 34 + Math.floor(Math.random() * 38);
  bubble.className = "bubble";
  bubble.type = "button";
  bubble.setAttribute("aria-label", "Pop a floating bubble");
  bubble.style.width = size + "px";
  bubble.style.height = size + "px";
  bubble.style.left = (5 + Math.random() * 84) + "%";
  bubble.style.top = (8 + Math.random() * 76) + "%";
  bubbleField.appendChild(bubble);
}

function popBubble(bubble) {
  if (bubble.disabled) return;
  bubble.disabled = true;
  bubble.classList.add("is-popping");
  window.setTimeout(function () {
    bubble.remove();
    addBubble();
  }, 280);
}

function setBreathPhase(phase) {
  breathPhase = phase;
  breathSeconds = phase === "inhale" ? 4 : 6;
  const circle = document.getElementById("breathing-circle");
  circle.classList.toggle("is-inhaling", phase === "inhale");
  circle.classList.toggle("is-exhaling", phase === "exhale");
  document.getElementById("breathing-guidance").textContent =
    (phase === "inhale" ? "Breathe in · " : "Breathe out · ") + breathSeconds;
}

function updateBreathingControls() {
  document.getElementById("breath-start").disabled = breathIsActive;
  document.getElementById("breath-pause").disabled = !breathIsActive;
  document.getElementById("breath-stop").disabled = !breathIsActive;
  document.getElementById("breath-length").disabled = breathIsActive;
  document.getElementById("breath-pause").textContent = breathIsPaused ? "Resume" : "Pause";
}

function stopBreathing(completed) {
  window.clearInterval(breathTimer);
  breathTimer = null;
  breathIsActive = false;
  breathIsPaused = false;
  document.getElementById("breathing-circle").classList.remove("is-inhaling", "is-exhaling", "is-paused");
  document.getElementById("breathing-guidance").textContent = completed
    ? "That's one small pause. Continue whenever you're ready."
    : "Ready when you are.";
  updateBreathingControls();
}

function tickBreathing() {
  breathSeconds -= 1;
  if (breathSessionLimit > 0) {
    breathSessionLeft -= 1;
    if (breathSessionLeft <= 0) {
      stopBreathing(true);
      return;
    }
  }

  if (breathSeconds <= 0) {
    setBreathPhase(breathPhase === "inhale" ? "exhale" : "inhale");
  } else {
    document.getElementById("breathing-guidance").textContent =
      (breathPhase === "inhale" ? "Breathe in · " : "Breathe out · ") + breathSeconds;
  }
}

function startBreathing() {
  if (breathIsActive) return;
  breathSessionLimit = Number(document.getElementById("breath-length").value);
  breathSessionLeft = breathSessionLimit;
  breathIsActive = true;
  breathIsPaused = false;
  updateBreathingControls();
  setBreathPhase("inhale");
  breathTimer = window.setInterval(tickBreathing, 1000);
}

function toggleBreathingPause() {
  if (!breathIsActive) return;
  const circle = document.getElementById("breathing-circle");
  if (breathIsPaused) {
    breathIsPaused = false;
    circle.classList.remove("is-paused");
    setBreathPhase("inhale");
    breathTimer = window.setInterval(tickBreathing, 1000);
  } else {
    breathIsPaused = true;
    window.clearInterval(breathTimer);
    circle.classList.add("is-paused");
    document.getElementById("breathing-guidance").textContent = "Paused. Resume whenever you like.";
  }
  updateBreathingControls();
}

function getDoodlePoint(event) {
  const bounds = doodleCanvas.getBoundingClientRect();
  return {
    x: event.clientX - bounds.left,
    y: event.clientY - bounds.top
  };
}

function startDoodle(event) {
  doodleIsDrawing = true;
  previousDoodlePoint = getDoodlePoint(event);
  doodleCanvas.setPointerCapture(event.pointerId);
  event.preventDefault();
}

function drawDoodle(event) {
  if (!doodleIsDrawing) return;
  const point = getDoodlePoint(event);
  doodleContext.beginPath();
  doodleContext.moveTo(previousDoodlePoint.x, previousDoodlePoint.y);
  doodleContext.lineTo(point.x, point.y);
  doodleContext.strokeStyle = doodleColor;
  doodleContext.lineWidth = 3.5;
  doodleContext.lineCap = "round";
  doodleContext.lineJoin = "round";
  doodleContext.stroke();
  previousDoodlePoint = point;
}

function stopDoodle() {
  doodleIsDrawing = false;
  previousDoodlePoint = null;
}

function resizeDoodleCanvas() {
  const oldCanvas = document.createElement("canvas");
  oldCanvas.width = doodleCanvas.width;
  oldCanvas.height = doodleCanvas.height;
  if (oldCanvas.width && oldCanvas.height) {
    oldCanvas.getContext("2d").drawImage(doodleCanvas, 0, 0);
  }

  const bounds = doodleCanvas.getBoundingClientRect();
  doodlePixelRatio = window.devicePixelRatio || 1;
  doodleCanvas.width = Math.round(bounds.width * doodlePixelRatio);
  doodleCanvas.height = Math.round(bounds.height * doodlePixelRatio);
  doodleContext = doodleCanvas.getContext("2d");
  doodleContext.setTransform(doodlePixelRatio, 0, 0, doodlePixelRatio, 0, 0);
  if (oldCanvas.width && oldCanvas.height) {
    doodleContext.drawImage(oldCanvas, 0, 0, bounds.width, bounds.height);
  }
}

function restartMemoryMatch() {
  window.clearTimeout(memoryTimer);
  const cards = memorySymbols.concat(memorySymbols).map(function (symbol, index) {
    return { id: index, symbol: symbol, flipped: false, matched: false };
  });
  memoryCards = shuffleMemoryCards(cards);
  memoryFirstCard = null;
  memorySecondCard = null;
  memoryMoves = 0;
  memoryPairs = 0;
  memoryLocked = false;
  document.getElementById("memory-status").textContent = "Find the matching pairs!";
  renderMemoryCards();
}

function flipMemoryCard(button) {
  const card = memoryCards[Number(button.dataset.memoryIndex)];
  if (!card || memoryLocked || card.flipped || card.matched) return;

  card.flipped = true;
  if (!memoryFirstCard) {
    memoryFirstCard = card;
    renderMemoryCards();
    return;
  }

  memorySecondCard = card;
  memoryMoves += 1;
  if (memoryFirstCard.symbol === memorySecondCard.symbol) {
    memoryFirstCard.matched = true;
    memorySecondCard.matched = true;
    memoryPairs += 1;
    memoryFirstCard = null;
    memorySecondCard = null;
    document.getElementById("memory-status").textContent = memoryPairs === memorySymbols.length
      ? "You matched them all in " + memoryMoves + " moves. Lovely memory!"
      : "A match! Keep going.";
    renderMemoryCards();
    return;
  }

  memoryLocked = true;
  document.getElementById("memory-status").textContent = "Not a pair — try to remember these.";
  renderMemoryCards();
  memoryTimer = window.setTimeout(function () {
    memoryFirstCard.flipped = false;
    memorySecondCard.flipped = false;
    memoryFirstCard = null;
    memorySecondCard = null;
    memoryLocked = false;
    document.getElementById("memory-status").textContent = "Find the matching pairs!";
    renderMemoryCards();
  }, 850);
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
  if (currentCategoryPick) document.getElementById("category-pick").innerHTML = createDiscoveryCard(currentCategoryPick);
}

function showSurpriseCardAgain() {
  const result = document.getElementById("surprise-result");
  result.innerHTML = `
    <div class="result-heading"><p class="eyebrow">A small unexpected detour</p><h2>Here's a little something.</h2></div>
    ${createDiscoveryCard(currentSurprise)}
    <button class="button button-outline result-again" id="next-surprise-button" type="button">Another little surprise <span aria-hidden="true">↻</span></button>`;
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
  restartTicTacToe();
  resetRockPaperScissors();
  restartMemoryMatch();
  renderSudokuBoard();
  restart2048Game();
  bubbleField = document.getElementById("bubble-field");
  for (let bubbleIndex = 0; bubbleIndex < 12; bubbleIndex += 1) addBubble();
  doodleCanvas = document.getElementById("doodle-canvas");
  resizeDoodleCanvas();

  document.querySelectorAll(".category-choice").forEach(function (choice) {
    choice.setAttribute("aria-pressed", "false");
    choice.addEventListener("click", function () { openCategoryChoice(choice); });
  });

  document.getElementById("show-all-button").addEventListener("click", function () {
    currentCategoryPick = null;
    document.getElementById("category-reveal").hidden = true;
    selectCategory("all");
  });
  document.getElementById("shuffle-button").addEventListener("click", shuffleDiscoveries);
  document.getElementById("surprise-button").addEventListener("click", showSurprise);
  document.getElementById("category-next-button").addEventListener("click", showCategoryPick);

  document.getElementById("daily-challenge-button").addEventListener("click", function () {
    const hint = document.getElementById("daily-challenge-hint");
    const expanded = this.getAttribute("aria-expanded") === "true";
    this.setAttribute("aria-expanded", !expanded);
    this.innerHTML = (expanded ? "Give me a hint" : "Hide the hint") + ' <span aria-hidden="true">↗</span>';
    hint.hidden = expanded;
  });

  document.getElementById("load-more-button").addEventListener("click", function () {
    visibleCount += 6;
    renderDiscoveries();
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

  document.querySelectorAll(".mark-choice").forEach(function (button) {
    button.addEventListener("click", function () {
      playerMark = button.dataset.mark;
      document.querySelectorAll(".mark-choice").forEach(function (choice) {
        const selected = choice === button;
        choice.classList.toggle("selected", selected);
        choice.setAttribute("aria-pressed", selected);
      });
      restartTicTacToe();
    });
  });
  document.getElementById("ttt-board").addEventListener("click", function (event) {
    const cell = event.target.closest(".ttt-cell");
    if (cell) playTicTacToeCell(cell);
  });
  document.getElementById("ttt-restart").addEventListener("click", restartTicTacToe);

  document.querySelectorAll(".rps-choice").forEach(function (button) {
    button.addEventListener("click", function () { playRockPaperScissors(button.dataset.rps); });
  });
  document.getElementById("rps-reset").addEventListener("click", resetRockPaperScissors);

  document.getElementById("memory-board").addEventListener("click", function (event) {
    const card = event.target.closest(".memory-card");
    if (card) flipMemoryCard(card);
  });
  document.getElementById("memory-restart").addEventListener("click", restartMemoryMatch);

  document.getElementById("sudoku-board").addEventListener("input", function (event) {
    const cell = event.target.closest(".sudoku-cell");
    if (!cell || cell.readOnly) return;
    cell.value = cell.value.replace(/[^1-9]/g, "").slice(-1);
    updateSudokuConflicts();
    setSudokuStatus("Entry updated. Check for conflicts whenever you're ready.", "");
  });
  document.getElementById("sudoku-check").addEventListener("click", checkSudoku);
  document.getElementById("sudoku-hint").addEventListener("click", giveSudokuHint);
  document.getElementById("sudoku-clear").addEventListener("click", clearSudokuEntries);
  document.getElementById("sudoku-solve").addEventListener("click", solveCurrentSudoku);
  document.getElementById("sudoku-restart").addEventListener("click", restartSudoku);

  document.getElementById("game2048-restart").addEventListener("click", restart2048Game);
  document.getElementById("game2048-board").addEventListener("pointerdown", handle2048PointerDown);
  document.getElementById("game2048-board").addEventListener("pointerup", handle2048PointerUp);
  document.getElementById("game2048-board").addEventListener("pointercancel", function () {
    game2048PointerStart = null;
  });
  window.addEventListener("keydown", handle2048Keydown);

  bubbleField.addEventListener("click", function (event) {
    const bubble = event.target.closest(".bubble");
    if (bubble) popBubble(bubble);
  });
  document.getElementById("breath-start").addEventListener("click", startBreathing);
  document.getElementById("breath-pause").addEventListener("click", toggleBreathingPause);
  document.getElementById("breath-stop").addEventListener("click", function () {
    stopBreathing(false);
  });

  document.querySelectorAll(".doodle-color").forEach(function (button) {
    button.addEventListener("click", function () {
      doodleColor = button.dataset.color;
      document.querySelectorAll(".doodle-color").forEach(function (colorButton) {
        const selected = colorButton === button;
        colorButton.classList.toggle("selected", selected);
        colorButton.setAttribute("aria-pressed", selected);
      });
    });
  });
  document.getElementById("doodle-clear").addEventListener("click", function () {
    doodleContext.clearRect(0, 0, doodleCanvas.width / doodlePixelRatio, doodleCanvas.height / doodlePixelRatio);
  });
  doodleCanvas.addEventListener("pointerdown", startDoodle);
  doodleCanvas.addEventListener("pointermove", drawDoodle);
  doodleCanvas.addEventListener("pointerup", stopDoodle);
  doodleCanvas.addEventListener("pointercancel", stopDoodle);
  window.addEventListener("resize", resizeDoodleCanvas);

  document.addEventListener("click", function (event) {
    const revealButton = event.target.closest(".card-action");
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
    if (surpriseAgain) showSurprise();
  });

  window.addEventListener("hashchange", updateNavigation);
});
