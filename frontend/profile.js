const profileState = { userId: getUserId() };

async function loadProfile() {
  if (!requireUser()) return;
  try {
    const [user, history] = await withLoading(() => Promise.all([
      apiFetch(`/api/users/${profileState.userId}`),
      apiFetch(`/api/users/${profileState.userId}/history`),
    ]));
    renderProfile(user);
    renderHistory(history);
  } catch (error) {
    showMessage(error.message, true);
    if (error.status === 404) logout();
  }
}

function renderProfile(user) {
  $("#profile-nickname").textContent = user.nickname;
  $("#profile-avatar").textContent = user.nickname.charAt(0).toUpperCase();
  $("#profile-created").textContent = `В игре с ${new Intl.DateTimeFormat("ru-RU", { dateStyle: "long" }).format(new Date(user.created_at))}`;
  $("#total-games").textContent = user.total_games;
  $("#wins").textContent = user.wins;
  $("#losses").textContent = user.losses;
  $("#edit-nickname").value = user.nickname;
  renderGameStats(user.game_stats || []);
  renderAchievements(user.achievements || [], user.achievements_completed || 0, user.achievements_total || 0);
}

function renderGameStats(stats) {
  const list = $("#game-stats-list");
  list.replaceChildren();
  stats.forEach((game) => {
    const card = document.createElement("article");
    card.className = "game-stat-card";
    card.innerHTML = `<div class="game-stat-heading"><h3>${escapeHtml(game.game_name)}</h3><strong>${game.total_games}</strong></div>
      <span class="muted">сыграно партий</span><div class="game-stat-values">
        <span class="result-win">Побед <b>${game.wins}</b></span>
        <span class="result-loss">Поражений <b>${game.losses}</b></span>
        <span class="result-draw">Ничьих <b>${game.draws}</b></span>
      </div>`;
    list.append(card);
  });
}

function renderHistory(matches) {
  const body = $("#history-body");
  body.replaceChildren();
  $("#empty-history").hidden = matches.length > 0;
  matches.forEach((match) => {
    const row = document.createElement("tr");
    const [label, className] = resultLabel(match.result);
    row.innerHTML = `<td>${new Intl.DateTimeFormat("ru-RU", { dateStyle: "short", timeStyle: "short" }).format(new Date(match.played_at))}</td>
      <td>${escapeHtml(match.game_name)}</td><td class="result ${className}">${label}</td><td>${match.moves_count}</td>
      <td><button class="button button-danger delete-match" data-match-id="${match.id}">Удалить</button></td>`;
    body.append(row);
  });
}

function renderAchievements(achievements, completed, total) {
  $("#achievements-progress").textContent = `${completed} / ${total}`;
  const list = $("#achievements-list");
  list.replaceChildren();
  achievements.forEach((achievement) => {
    const card = document.createElement("article");
    card.className = `achievement-card${achievement.completed ? " completed" : ""}`;
    card.innerHTML = `<div class="achievement-icon">${achievement.icon}</div>
      <div><h3>${escapeHtml(achievement.title)}</h3><p>${escapeHtml(achievement.description)}</p></div>
      <span class="achievement-state">${achievement.completed ? "Выполнено" : "Не выполнено"}</span>`;
    list.append(card);
  });
}

async function updateNickname(event) {
  event.preventDefault();
  const nickname = $("#edit-nickname").value.trim();
  if (!nickname) return showMessage("Введите никнейм", true);
  try {
    const user = await withLoading(() => apiFetch(
      `/api/users/${profileState.userId}?current_user_id=${profileState.userId}`,
      { method: "PUT", body: JSON.stringify({ nickname }) },
    ));
    renderProfile(user);
    $("#edit-modal").hidden = true;
    showMessage("Никнейм обновлён");
  } catch (error) { showMessage(error.message, true); }
}

async function deleteMatch(matchId) {
  if (!confirm("Удалить запись из истории?")) return;
  try {
    await withLoading(() => apiFetch(`/api/matches/${matchId}?current_user_id=${profileState.userId}`, { method: "DELETE" }));
    await loadProfile();
    showMessage("Запись удалена");
  } catch (error) { showMessage(error.message, true); }
}

async function deleteAccount() {
  if (!confirm("Удалить профиль и всю историю матчей?")) return;
  try {
    await withLoading(() => apiFetch(`/api/users/${profileState.userId}?current_user_id=${profileState.userId}`, { method: "DELETE" }));
    logout();
  } catch (error) { showMessage(error.message, true); }
}

document.addEventListener("DOMContentLoaded", () => {
  if (!getUserId()) { requireUser(); return; }
  $("#edit-nickname-button").addEventListener("click", () => { $("#edit-modal").hidden = false; });
  $("#edit-nickname-form").addEventListener("submit", updateNickname);
  $("#delete-account-button").addEventListener("click", deleteAccount);
  $("#profile-logout-button").addEventListener("click", () => {
    if (confirm("Выйти из текущего профиля?")) logout();
  });
  $("#history-body").addEventListener("click", (event) => {
    const button = event.target.closest("[data-match-id]");
    if (button) deleteMatch(button.dataset.matchId);
  });
  loadProfile();
});
