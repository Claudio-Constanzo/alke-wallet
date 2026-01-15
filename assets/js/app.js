const STORAGE_KEY = "alke_wallet_v1";
const LOGIN_KEY = "alke_logged_in";

/* ---------- Helpers storage ---------- */
function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return { balance: 0, transactions: [] };

  try {
    const data = JSON.parse(raw);
    return {
      balance: Number.isFinite(Number(data.balance)) ? Number(data.balance) : 0,
      transactions: Array.isArray(data.transactions) ? data.transactions : [],
    };
  } catch {
    return { balance: 0, transactions: [] };
  }
}

function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

/* ---------- Helpers format ---------- */
function formatCLP(n) {
  const num = Math.round(Number(n) || 0);
  return "$" + num.toLocaleString("es-CL");
}

function nowLabel() {
  const d = new Date();
  return d.toLocaleString("es-CL", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function addTransaction(tx) {
  const state = loadState();
  state.transactions.unshift(tx);
  state.transactions = state.transactions.slice(0, 25);
  saveState(state);
}

function setBalance(newBalance) {
  const state = loadState();
  state.balance = Math.max(0, Math.round(Number(newBalance) || 0));
  saveState(state);
}

/* ---------- UI updates ---------- */
function updateBalanceUI() {
  const el = document.getElementById("balanceAmount");
  if (!el) return;
  const state = loadState();
  el.textContent = Math.round(state.balance).toLocaleString("es-CL");
}

function renderTransactions() {
  const container = document.getElementById("transactionsContainer");
  if (!container) return;

  const state = loadState();
  container.innerHTML = "";

  if (!state.transactions.length) {
    const p = document.createElement("p");
    p.className = "mb-0";
    p.textContent = "No hay movimientos todavía.";
    container.appendChild(p);
    return;
  }

  state.transactions.forEach((tx) => {
    const item = document.createElement("div");
    item.className = "tx-item";

    const top = document.createElement("div");
    top.className = "d-flex justify-content-between align-items-center";

    const left = document.createElement("strong");
    left.textContent = tx.type;

    const right = document.createElement("span");
    right.className = "text-white-50";
    right.textContent = `${tx.sign} ${formatCLP(tx.amount)}`;

    top.appendChild(left);
    top.appendChild(right);

    const meta = document.createElement("small");
    meta.className = "text-white-50";
    meta.textContent = `${tx.date} • ${tx.detail}`;

    item.appendChild(top);
    item.appendChild(meta);

    container.appendChild(item);
  });
}

/* ---------- Validations ---------- */
function isNonEmptyMin(str, minLen = 3) {
  return typeof str === "string" && str.trim().length >= minLen;
}

function isPositiveNumber(n) {
  return Number.isFinite(n) && n > 0;
}

function isValidName(name) {
  // Solo letras (incluye acentos) y espacios
  const regex = /^[A-Za-zÁÉÍÓÚáéíóúÑñ\s]+$/;
  return regex.test(name.trim());
}

/* ---------- Demo session / routing ---------- */
function isLoggedIn() {
  return localStorage.getItem(LOGIN_KEY) === "1";
}

function protectPages() {
  const onLoginPage = document.body.classList.contains("page-login");

  if (!isLoggedIn() && !onLoginPage) {
    window.location.href = "login.html";
  }
}

function bindLogout() {
  const btn = document.getElementById("logoutBtn");
  if (!btn) return;

  btn.addEventListener("click", () => {
    localStorage.removeItem(LOGIN_KEY);
  });
}

/* ---------- Login page ---------- */
function bindLoginForm() {
  const form = document.getElementById("loginForm");
  if (!form) return;

  const emailEl = document.getElementById("email");
  const passEl = document.getElementById("password");
  const errEl = document.getElementById("loginError");

  form.addEventListener("submit", (e) => {
    e.preventDefault();

    errEl?.classList.add("d-none");
    emailEl?.classList.remove("is-invalid");
    passEl?.classList.remove("is-invalid");

    const email = (emailEl?.value || "").trim();
    const pass = (passEl?.value || "");

    const emailOk = !!emailEl && emailEl.checkValidity() && email.length > 0;
    const passOk = pass.length >= 6;

    if (!emailOk) emailEl?.classList.add("is-invalid");
    if (!passOk) passEl?.classList.add("is-invalid");

    if (!emailOk || !passOk) {
      errEl?.classList.remove("d-none");
      return;
    }

    localStorage.setItem(LOGIN_KEY, "1");
    window.location.href = "menu.html";
  });
}

/* ---------- Deposit page ---------- */
function bindDepositForm() {
  const form = document.getElementById("depositForm");
  if (!form) return;

  form.addEventListener("submit", (e) => {
    e.preventDefault();

    const amountEl = document.getElementById("depositAmount");
    const noteEl = document.getElementById("depositNote");

    const amount = Number(amountEl?.value);
    const note = (noteEl?.value || "").trim();

    if (!isPositiveNumber(amount)) {
      alert("Ingresa un monto válido mayor a 0.");
      amountEl?.focus();
      return;
    }

    const state = loadState();
    const rounded = Math.round(amount);

    setBalance(state.balance + rounded);

    addTransaction({
      type: "Depósito",
      sign: "+",
      amount: rounded,
      date: nowLabel(),
      detail: note ? `Descripción: ${note}` : "Depósito realizado",
    });

    form.reset();
    updateBalanceUI();
    alert("Depósito registrado ");
  });
}

/* ---------- Send money page ---------- */
function bindSendMoneyForm() {
  const form = document.getElementById("sendMoneyForm");
  if (!form) return;

  const nameEl = document.getElementById("contactName");
  const aliasEl = document.getElementById("contactAlias");
  const amountEl = document.getElementById("sendAmount");
  const msgEl = document.getElementById("sendMessage");

  //  PRO: bloquear caracteres inválidos en tiempo real (solo letras/espacios)
  nameEl?.addEventListener("input", () => {
    nameEl.value = nameEl.value.replace(/[^A-Za-zÁÉÍÓÚáéíóúÑñ\s]/g, "");
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();

    const name = (nameEl?.value || "").trim();
    const alias = (aliasEl?.value || "").trim();
    const amount = Number(amountEl?.value);
    const msg = (msgEl?.value || "").trim();

    //  Validación nombre: min 3 + solo letras/espacios
    if (!isNonEmptyMin(name, 3) || !isValidName(name)) {
      alert("Nombre inválido. Usa solo letras y espacios (mínimo 3 caracteres).");
      nameEl?.focus();
      return;
    }

    if (!isNonEmptyMin(alias, 3)) {
      alert("Alias/Cuenta: mínimo 3 caracteres.");
      aliasEl?.focus();
      return;
    }

    if (!isPositiveNumber(amount)) {
      alert("Monto: debe ser mayor a 0.");
      amountEl?.focus();
      return;
    }

    const state = loadState();
    const rounded = Math.round(amount);

    if (rounded > state.balance) {
      alert(`Saldo insuficiente. Tu saldo actual es ${formatCLP(state.balance)}.`);
      amountEl?.focus();
      return;
    }

    setBalance(state.balance - rounded);

    addTransaction({
      type: "Envío",
      sign: "-",
      amount: rounded,
      date: nowLabel(),
      detail: `Para: ${alias}${msg ? ` • Mensaje: ${msg}` : ""}`,
    });

    form.reset();
    alert("Envío registrado ");
  });
}

/* ---------- Init ---------- */
function init() {
  document.documentElement.classList.add("js-enabled");

  protectPages();
  bindLogout();
  bindLoginForm();

  updateBalanceUI();
  renderTransactions();

  bindDepositForm();
  bindSendMoneyForm();
}

document.addEventListener("DOMContentLoaded", init);


function jqFlash(message, type = "success") {
  if (!window.jQuery) return;

  const $box = $("#flashMessage");
  if (!$box.length) return;

  $box.removeClass("d-none alert-success alert-info alert-warning alert-danger");
  $box.addClass(`alert-${type}`);
  $box.text(message);

  $box.stop(true, true).hide().fadeIn(180).delay(1800).fadeOut(220, () => {
    $box.addClass("d-none");
  });
}

function jqMenuAnimations() {
  if (!window.jQuery) return;
  if (!$("body").hasClass("page-menu")) return;

  $("main").hide().fadeIn(250);

  // Hover suave en links del navbar
  $(".navbar .nav-link").on("mouseenter", function () {
    $(this).stop(true).animate({ opacity: 1 }, 120);
  }).on("mouseleave", function () {
    $(this).stop(true).animate({ opacity: 0.85 }, 120);
  });

  $(".navbar .nav-link").css("opacity", 0.85);
}

function parseContactLiText(text) {
  const parts = text.split("alias:");
  const name = parts[0].replace("—", "").trim();
  const alias = (parts[1] || "").trim();
  return { name, alias };
}

function jqAutocompleteContacts() {
  if (!window.jQuery) return;
  if (!$("body").hasClass("page-sendmoney")) return;

  const $search = $("#searchContact");
  const $list = $("#contactsList");
  const $name = $("#contactName");
  const $alias = $("#contactAlias");

  if (!$search.length || !$list.length) return;

  // Caja sugerencias
  const $wrap = $("<div/>").css("position", "relative");
  $search.wrap($wrap);
  const $box = $('<div class="autocomplete-box d-none"></div>');
  $search.parent().append($box);

  function buildSuggestions(query) {
    $box.empty();

    if (!query) {
      $box.addClass("d-none");
      $list.find("li").removeClass("d-none");
      return;
    }

    const q = query.toLowerCase();
    const items = [];

    $list.find("li").each(function () {
      const txt = $(this).text().trim();
      const match = txt.toLowerCase().includes(q);

      // Filtra lista visible (cumple “optimizar UX”)
      $(this).toggleClass("d-none", !match);

      if (match) items.push(txt);
    });

    if (!items.length) {
      $box.addClass("d-none");
      return;
    }

    // Autocomplete (max 6 sugerencias)
    items.slice(0, 6).forEach((txt) => {
      const $item = $('<div class="autocomplete-item"></div>');
      $item.text(txt);
      $item.on("click", () => {
        const { name, alias } = parseContactLiText(txt);

        // Rellena formulario
        $name.val(name);
        $alias.val(alias);

        // limpia
        $search.val("");
        $box.addClass("d-none");

        // Efecto visual
        jqFlash(`Contacto seleccionado: ${name}`, "info");
      });

      $box.append($item);
    });

    $box.removeClass("d-none").hide().fadeIn(120);
  }

  // Evento jQuery: input
  $search.on("input", function () {
    buildSuggestions($(this).val().trim());
  });

  // Cerrar al click fuera
  $(document).on("click", function (e) {
    if (!$(e.target).closest($search.parent()).length) {
      $box.addClass("d-none");
    }
  });
}

function jqHookTransactionsFeedback() {
  if (!window.jQuery) return;

  // Deposit: cuando se envía el form, mostramos flash
  $("#depositForm").on("submit", function () {
  
    setTimeout(() => {
      if ($("#balanceAmount").length) jqFlash("Saldo actualizado ✔", "success");
    }, 0);
  });

  $("#sendMoneyForm").on("submit", function () {
    setTimeout(() => {
      jqFlash("Operación registrada ✔", "success");
    }, 0);
  });
}

/* Inicialización jQuery  */
document.addEventListener("DOMContentLoaded", () => {
  if (!window.jQuery) return;

  jqMenuAnimations();
  jqAutocompleteContacts();
  jqHookTransactionsFeedback();
});
