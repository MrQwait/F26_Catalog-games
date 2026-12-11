const API_BASE = localStorage.getItem("api_base") || "http://127.0.0.1:8000";
const USER_KEY = "current_user_id";

const $ = (selector) => document.querySelector(selector);
let loadingCount = 0;
let toastTimer;

function getUserId() {
  const id = Number(localStorage.getItem(USER_KEY));
  return Number.isInteger(id) && id > 0 ? id : null;
}

function setLoading(value) {
  loadingCount = Math.max(0, loadingCount + (value ? 1 : -1));
  const indicator = $("#loading-indicator");
  if (indicator) indicator.hidden = loadingCount === 0;
}

function showMessage(message, isError = false) {
  const element = $("#toast");
  if (!element) return;
  element.textContent = message;
  element.className = `toast show${isError ? " error" : ""}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { element.className = "toast"; }, 4000);
}

async function apiFetch(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
  });
  if (!response.ok) {
    let message = `Ошибка сервера (${response.status})`;
    try {
      const body = await response.json();
      if (typeof body.detail === "string") message = body.detail;
      else if (body.errors?.length) message = body.errors.map((item) => item.msg).join(", ");
    } catch (_) { /* Ответ не был JSON. */ }
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  return response.status === 204 ? null : response.json();
}

async function withLoading(task) {
  setLoading(true);
  try { return await task(); } finally { setLoading(false); }
}

function requireUser() {
  if (!getUserId()) {
    window.location.href = "index.html";
    return false;
  }
  return true;
}

function logout() {
  localStorage.removeItem(USER_KEY);
  window.location.href = "index.html";
}

function escapeHtml(value) {
  const element = document.createElement("span");
  element.textContent = value;
  return element.innerHTML;
}

function resultLabel(result) {
  return {
    win: ["Победа", "result-win"],
    loss: ["Поражение", "result-loss"],
    draw: ["Ничья", "result-draw"],
  }[result] || [result, ""];
}

document.addEventListener("DOMContentLoaded", () => {
  $("#logout-button")?.addEventListener("click", logout);
  document.querySelectorAll("[data-close]").forEach((button) => {
    button.addEventListener("click", () => { $(`#${button.dataset.close}`).hidden = true; });
  });
});
