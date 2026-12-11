const welcomeSection = $("#welcome-section");
const catalogContent = $("#catalog-content");

async function loadCatalogUser() {
  const userId = getUserId();
  if (!userId) {
    welcomeSection.hidden = false;
    return;
  }
  try {
    const user = await withLoading(() => apiFetch(`/api/users/${userId}`));
    welcomeSection.hidden = true;
    catalogContent.hidden = false;
    $("#header-nickname").textContent = user.nickname;
    $("#header-avatar").textContent = user.nickname.charAt(0).toUpperCase();
  } catch (error) {
    showMessage(error.message, true);
    if (error.status === 404) {
      localStorage.removeItem(USER_KEY);
      welcomeSection.hidden = false;
    }
  }
}

async function createCatalogUser(event) {
  event.preventDefault();
  const nickname = $("#new-nickname").value.trim();
  const password = $("#new-password").value;
  const passwordConfirmation = $("#repeat-password").value;
  if (!nickname) return showMessage("Введите псевдоним", true);
  if (password !== passwordConfirmation) return showMessage("Пароли не совпадают", true);
  try {
    const user = await withLoading(() => apiFetch("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ nickname, password, password_confirmation: passwordConfirmation }),
    }));
    localStorage.setItem(USER_KEY, String(user.id));
    showMessage("Профиль создан");
    $("#register-form").reset();
    await loadCatalogUser();
  } catch (error) {
    showMessage(error.message, true);
  }
}

async function loginUser(event) {
  event.preventDefault();
  try {
    const user = await withLoading(() => apiFetch("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        nickname: $("#login-nickname").value.trim(),
        password: $("#login-password").value,
      }),
    }));
    localStorage.setItem(USER_KEY, String(user.id));
    $("#login-form").reset();
    showMessage("Вы вошли в профиль");
    await loadCatalogUser();
  } catch (error) {
    showMessage(error.message, true);
  }
}

function switchAuthMode(mode) {
  const register = mode === "register";
  $("#login-form").hidden = register;
  $("#register-form").hidden = !register;
  $("#login-tab").classList.toggle("active", !register);
  $("#register-tab").classList.toggle("active", register);
  $("#auth-title").textContent = register ? "Создайте аккаунт" : "Войдите в профиль";
  $("#auth-subtitle").textContent = register
    ? "Псевдоним и пароль понадобятся для последующего входа."
    : "Введите свои данные, чтобы продолжить игру.";
}

document.addEventListener("DOMContentLoaded", () => {
  $("#register-form")?.addEventListener("submit", createCatalogUser);
  $("#login-form")?.addEventListener("submit", loginUser);
  $("#login-tab")?.addEventListener("click", () => switchAuthMode("login"));
  $("#register-tab")?.addEventListener("click", () => switchAuthMode("register"));
  loadCatalogUser();
});
