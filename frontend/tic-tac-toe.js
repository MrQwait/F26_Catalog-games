const ticState = { userId: getUserId(), board: [], active: false, aiThinking: false, moves: 0 };

function ticWinner(board) {
  const lines = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8]];
  const diagonalLines = [[0, 4, 8], [2, 4, 6]];
  const line = [...lines, ...diagonalLines].find(([a, b, c]) => board[a] && board[a] === board[b] && board[a] === board[c]);
  return line ? board[line[0]] : board.every(Boolean) ? "draw" : null;
}

function renderTicBoard() {
  const board = $("#board");
  board.replaceChildren();
  ticState.board.forEach((value, index) => {
    const cell = document.createElement("button");
    cell.className = `cell${value === "X" ? " cell-x" : value === "O" ? " cell-o" : ""}`;
    cell.type = "button";
    cell.textContent = value === "X" ? "×" : value === "O" ? "○" : "";
    cell.disabled = Boolean(value) || !ticState.active || ticState.aiThinking;
    cell.setAttribute("aria-label", `Клетка ${index + 1}${value ? `: ${value}` : ""}`);
    cell.addEventListener("click", () => humanMove(index));
    board.append(cell);
  });
}

function startTicGame() {
  ticState.board = Array(9).fill("");
  ticState.active = true;
  ticState.aiThinking = false;
  ticState.moves = 0;
  $("#game-status").textContent = "Ваш ход — вы играете за X";
  $("#start-game-button")?.setAttribute("hidden", "");
  $("#restart-game-button").hidden = true;
  renderTicBoard();
}

function humanMove(index) {
  if (!ticState.active || ticState.aiThinking || ticState.board[index]) return;
  ticState.board[index] = "X";
  ticState.moves += 1;
  renderTicBoard();
  if (finishTicGame()) return;
  ticState.aiThinking = true;
  $("#game-status").textContent = "ИИ думает…";
  renderTicBoard();
  setTimeout(aiMove, 400);
}

function aiMove() {
  const free = ticState.board.map((item, index) => item ? null : index).filter((index) => index !== null);
  if (free.length) {
    ticState.board[free[Math.floor(Math.random() * free.length)]] = "O";
    ticState.moves += 1;
  }
  ticState.aiThinking = false;
  renderTicBoard();
  if (!finishTicGame()) $("#game-status").textContent = "Ваш ход — вы играете за X";
}

function finishTicGame() {
  const winner = ticWinner(ticState.board);
  if (!winner) return false;
  ticState.active = false;
  const result = winner === "X" ? "win" : winner === "O" ? "loss" : "draw";
  $("#game-status").textContent = { win: "Победа! 🎉", loss: "Поражение", draw: "Ничья" }[result];
  $("#restart-game-button").hidden = false;
  saveTicResult(result);
  return true;
}

async function saveTicResult(result) {
  try {
    await withLoading(() => apiFetch(`/api/matches/finish?current_user_id=${ticState.userId}`, {
      method: "POST",
      body: JSON.stringify({ user_id: ticState.userId, game_name: "Крестики-нолики", result, moves_count: ticState.moves }),
    }));
    showMessage("Результат сохранён в профиле");
  } catch (error) {
    showMessage(`Результат не сохранён: ${error.message}`, true);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  if (!requireUser()) return;
  $("#restart-game-button").addEventListener("click", startTicGame);
  startTicGame();
});
