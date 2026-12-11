const terraState = {
  width: 8, height: 8, board: [], current: 1, dice: null, rotated: false,
  active: false, idleTurns: 0, placedBlocks: 0, preview: null, playerName: "Игрок", skips: [0, 0],
};

function playerStart(player) {
  return player === 1 ? { x: 0, y: 0 } : { x: terraState.width - 1, y: terraState.height - 1 };
}
function indexAt(x, y) { return y * terraState.width + x; }
function blockSize() {
  if (!terraState.dice) return null;
  const [a, b] = terraState.dice;
  return terraState.rotated ? { width: b, height: a } : { width: a, height: b };
}
function inBounds(x, y, width, height) {
  return x >= 0 && y >= 0 && x + width <= terraState.width && y + height <= terraState.height;
}
function touchesOwnArea(x, y, width, height) {
  for (let row = y; row < y + height; row++) {
    if (x > 0 && terraState.board[indexAt(x - 1, row)] === terraState.current) return true;
    if (x + width < terraState.width && terraState.board[indexAt(x + width, row)] === terraState.current) return true;
  }
  for (let column = x; column < x + width; column++) {
    if (y > 0 && terraState.board[indexAt(column, y - 1)] === terraState.current) return true;
    if (y + height < terraState.height && terraState.board[indexAt(column, y + height)] === terraState.current) return true;
  }
  return false;
}
function validPlacement(x, y, width, height) {
  if (!inBounds(x, y, width, height)) return false;
  for (let row = y; row < y + height; row++) {
    for (let column = x; column < x + width; column++) {
      if (terraState.board[indexAt(column, row)] !== 0) return false;
    }
  }
  const hasOwnCells = terraState.board.some((cell) => cell === terraState.current);
  if (!hasOwnCells) {
    const start = playerStart(terraState.current);
    return start.x >= x && start.x < x + width && start.y >= y && start.y < y + height;
  }
  return touchesOwnArea(x, y, width, height);
}
function placementsFor(player, dice, rotated = false) {
  const previous = { current: terraState.current, dice: terraState.dice, rotated: terraState.rotated };
  terraState.current = player; terraState.dice = dice; terraState.rotated = rotated;
  const size = blockSize(); const placements = [];
  for (let y = 0; y < terraState.height; y++) {
    for (let x = 0; x < terraState.width; x++) {
      if (validPlacement(x, y, size.width, size.height)) placements.push({ x, y, ...size });
    }
  }
  Object.assign(terraState, previous);
  return placements;
}
function humanPlacements() {
  if (!terraState.dice) return [];
  return placementsFor(1, terraState.dice, terraState.rotated);
}
function randomDice() { return [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)]; }
function getPreviewPosition(x, y) {
  const size = blockSize();
  if (!size) return null;
  const topLeftX = Math.max(0, Math.min(terraState.width - size.width, x - Math.floor(size.width / 2)));
  const topLeftY = Math.max(0, Math.min(terraState.height - size.height, y - Math.floor(size.height / 2)));
  return { x: topLeftX, y: topLeftY, ...size };
}
function setPreview(x, y) {
  const position = getPreviewPosition(x, y);
  terraState.preview = position && validPlacement(position.x, position.y, position.width, position.height) ? position : { ...position, invalid: true };
  paintPreview();
}
function paintPreview() {
  const preview = terraState.preview;
  document.querySelectorAll(".terra-cell").forEach((cell, cellIndex) => {
    const x = cellIndex % terraState.width;
    const y = Math.floor(cellIndex / terraState.width);
    const inPreview = preview && x >= preview.x && x < preview.x + preview.width && y >= preview.y && y < preview.y + preview.height;
    cell.classList.toggle("preview-valid", Boolean(inPreview && !preview.invalid));
    cell.classList.toggle("preview-invalid", Boolean(inPreview && preview.invalid));
  });
}

function renderBoard() {
  const board = $("#terra-board");
  board.style.gridTemplateColumns = `repeat(${terraState.width}, minmax(18px, 1fr))`;
  board.replaceChildren();
  const preview = terraState.preview;
  for (let y = 0; y < terraState.height; y++) {
    for (let x = 0; x < terraState.width; x++) {
      const cell = document.createElement("button");
      const owner = terraState.board[indexAt(x, y)];
      const inPreview = preview && x >= preview.x && x < preview.x + preview.width && y >= preview.y && y < preview.y + preview.height;
      cell.type = "button";
      cell.className = `terra-cell${owner ? ` owner-${owner}` : ""}${inPreview ? ` preview-${preview.invalid ? "invalid" : "valid"}` : ""}`;
      cell.addEventListener("mouseenter", () => terraState.dice && terraState.current === 1 && setPreview(x, y));
      cell.addEventListener("mousemove", () => terraState.dice && terraState.current === 1 && setPreview(x, y));
      cell.addEventListener("click", () => {
        const selected = terraState.preview;
        if (terraState.current === 1 && selected && !selected.invalid) placeBlock(selected.x, selected.y, selected.width, selected.height);
      });
      board.append(cell);
    }
  }
}

function updateScores() {
  $("#score-p1").textContent = terraState.board.filter((cell) => cell === 1).length;
  $("#score-p2").textContent = terraState.board.filter((cell) => cell === 2).length;
  $("#skips-p1").textContent = `${terraState.skips[0]} / 3`;
  $("#skips-p2").textContent = `${terraState.skips[1]} / 3`;
}
function playSkipSound(actor) {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;
  const context = new AudioContext();
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = "sine";
  oscillator.frequency.value = actor === "player" ? 280 : 220;
  gain.gain.setValueAtTime(0.0001, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.045, context.currentTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.16);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start();
  oscillator.stop(context.currentTime + 0.17);
  oscillator.addEventListener("ended", () => context.close(), { once: true });
}
function updateControls() {
  const placements = humanPlacements();
  $("#roll-button").disabled = !terraState.active || terraState.current !== 1 || Boolean(terraState.dice);
  $("#rotate-button").disabled = !terraState.dice || terraState.dice[0] === terraState.dice[1];
  $("#skip-button").disabled = !terraState.dice || placements.length > 0;
}
function rollDice() {
  if (!terraState.active || terraState.current !== 1 || terraState.dice) return;
  terraState.dice = randomDice(); terraState.rotated = false; terraState.preview = null;
  $("#dice-values").textContent = terraState.dice.join(" × ");
  const placements = humanPlacements();
  $("#terra-message").textContent = placements.length
    ? "Наведите курсор на поле: цветная область покажет будущий блок. Кликните, чтобы поставить его."
    : "В этой ориентации ходов нет. Поверните блок или пропустите ход.";
  updateControls(); renderBoard();
}
function rotateBlock() {
  if (!terraState.dice || terraState.dice[0] === terraState.dice[1]) return;
  terraState.rotated = !terraState.rotated; terraState.preview = null;
  const placements = humanPlacements();
  $("#terra-message").textContent = placements.length
    ? "Ориентация изменена. Наведите курсор на подходящее место."
    : "В этой ориентации мест нет. Можно повернуть обратно или пропустить ход.";
  updateControls(); renderBoard();
}
function writeBlock(player, x, y, width, height) {
  for (let row = y; row < y + height; row++) {
    for (let column = x; column < x + width; column++) terraState.board[indexAt(column, row)] = player;
  }
  terraState.placedBlocks++;
}
function placeBlock(x, y, width, height) {
  if (!validPlacement(x, y, width, height)) return;
  writeBlock(1, x, y, width, height);
  terraState.skips[0] = 0;
  terraState.dice = null; terraState.preview = null; terraState.idleTurns = 0;
  updateScores(); renderBoard(); aiTurn();
}
function skipTurn() {
  if (!terraState.dice || humanPlacements().length) return;
  terraState.skips[0]++;
  terraState.dice = null; terraState.preview = null;
  updateScores();
  playSkipSound("player");
  if (terraState.skips[0] >= 3) {
    endGame("loss");
    return;
  }
  $("#terra-message").textContent = "Ход пропущен. ИИ думает…";
  updateControls(); renderBoard(); aiTurn();
}
function aiTurn() {
  if (!terraState.active || terraState.board.every(Boolean)) return endGame();
  terraState.current = 2; terraState.dice = randomDice();
  let choices = placementsFor(2, terraState.dice, false);
  let rotated = false;
  if (!choices.length && terraState.dice[0] !== terraState.dice[1]) {
    choices = placementsFor(2, terraState.dice, true); rotated = true;
  }
  if (!choices.length) {
    terraState.skips[1]++; terraState.current = 1; terraState.dice = null;
    updateScores();
    playSkipSound("ai");
    if (terraState.skips[1] >= 3) {
      endGame("win");
      return;
    }
    $("#terra-message").textContent = "У ИИ нет подходящего места. Ваш ход.";
    updateControls(); renderBoard();
    return;
  }
  terraState.rotated = rotated;
  const choice = choices[Math.floor(Math.random() * choices.length)];
  writeBlock(2, choice.x, choice.y, choice.width, choice.height);
  terraState.idleTurns = 0; terraState.skips[1] = 0; terraState.current = 1; terraState.dice = null;
  $("#dice-values").textContent = "—";
  $("#terra-message").textContent = "Ваш ход. Бросьте кубики.";
  updateScores(); updateControls(); renderBoard();
  if (terraState.board.every(Boolean)) endGame();
}
function startTerraGame() {
  terraState.width = Math.max(4, Math.min(18, Number($("#map-width").value) || 8));
  terraState.height = Math.max(4, Math.min(18, Number($("#map-height").value) || 8));
  terraState.playerName = "Вы";
  terraState.board = Array(terraState.width * terraState.height).fill(0);
  terraState.current = 1; terraState.dice = null; terraState.rotated = false;
  terraState.active = true; terraState.idleTurns = 0; terraState.placedBlocks = 0; terraState.preview = null; terraState.skips = [0, 0];
  $("#setup-screen").hidden = true; $("#game-screen").hidden = false; $("#terra-result").hidden = true;
  $("#turn-player").textContent = terraState.playerName; $("#dice-values").textContent = "—";
  $("#terra-message").textContent = "Ваш ход. Бросьте кубики.";
  updateScores(); updateControls(); renderBoard();
}
function endGame(forcedResult = null) {
  if (!terraState.active) return;
  terraState.active = false;
  const p1 = terraState.board.filter((cell) => cell === 1).length;
  const p2 = terraState.board.filter((cell) => cell === 2).length;
  const result = forcedResult || (p1 === p2 ? "draw" : p1 > p2 ? "win" : "loss");
  $("#terra-result-title").textContent = result === "draw" ? "Ничья!" : result === "win" ? "Вы победили! 🎉" : "ИИ победил";
  $("#terra-result-text").textContent = `${terraState.playerName}: ${p1} клеток · ИИ: ${p2} клеток. Пропуски: ${terraState.skips[0]} / ${terraState.skips[1]}.`;
  $("#game-screen").hidden = true; $("#terra-result").hidden = false; saveTerraResult(result);
}
async function saveTerraResult(result) {
  const userId = getUserId();
  try {
    await withLoading(() => apiFetch(`/api/matches/finish?current_user_id=${userId}`, {
      method: "POST",
      body: JSON.stringify({ user_id: userId, game_name: "Terra Dice", result, moves_count: terraState.placedBlocks, skips_count: terraState.skips[0] }),
    }));
    showMessage("Результат сохранён в профиле");
  } catch (error) { showMessage(`Результат не сохранён: ${error.message}`, true); }
}
document.addEventListener("DOMContentLoaded", () => {
  if (!requireUser()) return;
  $("#start-terra-button").addEventListener("click", startTerraGame);
  $("#roll-button").addEventListener("click", rollDice); $("#rotate-button").addEventListener("click", rotateBlock);
  $("#skip-button").addEventListener("click", skipTurn);
  const showSetup = () => { $("#game-screen").hidden = true; $("#terra-result").hidden = true; $("#setup-screen").hidden = false; };
  $("#new-terra-button").addEventListener("click", showSetup); $("#result-new-button").addEventListener("click", showSetup);
  window.addEventListener("keydown", (event) => {
    if (event.code === "KeyR" && !event.ctrlKey && !event.altKey && !event.metaKey && !$("#rotate-button").disabled) {
      event.preventDefault();
      rotateBlock();
    }
  });
});
