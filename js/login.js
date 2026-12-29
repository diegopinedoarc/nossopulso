import * as fb from "./firebase.js";
import { $, $$, hideLoading, toast } from "./ui.js";

const form = $("#auth-form");
const errEl = $("#auth-error");
const submitBtn = $("#btn-submit");
let mode = "login";
let busy = false;

if (!fb.isConfigured) $("#config-warning").hidden = false;

const MESSAGES = {
  "auth/invalid-email": "El email no es válido.",
  "auth/missing-password": "Escribí tu contraseña.",
  "auth/weak-password": "La contraseña es muy corta (mínimo 6 caracteres).",
  "auth/email-already-in-use": "Ya existe una cuenta con ese email. Probá ingresar.",
  "auth/invalid-credential": "Email o contraseña incorrectos.",
  "auth/wrong-password": "Email o contraseña incorrectos.",
  "auth/user-not-found": "Email o contraseña incorrectos.",
  "auth/too-many-requests": "Demasiados intentos. Esperá unos minutos y probá de nuevo.",
  "auth/popup-closed-by-user": "",
  "auth/cancelled-popup-request": "",
  "auth/popup-blocked": "El navegador bloqueó la ventana de Google. Permitila e intentá de nuevo.",
  "auth/network-request-failed": "Sin conexión. Revisá tu internet.",
  "auth/unauthorized-domain": "Este dominio no está autorizado en Firebase (Authentication → Configuración → Dominios autorizados).",
};
const showError = (e) => {
  console.error(e);
  errEl.textContent = e?.code in MESSAGES ? MESSAGES[e.code] : "No se pudo completar la acción. Intentá de nuevo.";
};

function setMode(next) {
  mode = next;
  $$(".auth-tabs button").forEach((b) => b.classList.toggle("active", b.dataset.mode === next));
  $("#name-field").hidden = next !== "register";
  $("#f-pass").autocomplete = next === "register" ? "new-password" : "current-password";
  submitBtn.textContent = next === "register" ? "Crear cuenta" : "Ingresar";
  $("#btn-reset").hidden = next === "register";
  errEl.textContent = "";
}
$$(".auth-tabs button").forEach((b) => b.addEventListener("click", () => setMode(b.dataset.mode)));

function setBusy(v) {
  busy = v;
  submitBtn.disabled = v;
  $("#btn-google").disabled = v;
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (busy) return;
  errEl.textContent = "";
  const email = $("#f-email").value.trim();
  const pass = $("#f-pass").value;
  const name = $("#f-name").value.trim();
  if (!email || !pass) { errEl.textContent = "Completá email y contraseña."; return; }
  if (mode === "register" && !name) { errEl.textContent = "Contanos tu nombre."; return; }
  setBusy(true);
  try {
    if (mode === "register") {
      sessionStorage.setItem("nosso_name_hint", name);
      await fb.registerEmail(name, email, pass);
    } else {
      await fb.loginEmail(email, pass);
    }
  } catch (err) { showError(err); setBusy(false); }
});

$("#btn-google").addEventListener("click", async () => {
  if (busy) return;
  errEl.textContent = "";
  setBusy(true);
  try { await fb.loginGoogle(); } catch (err) { showError(err); setBusy(false); }
});

$("#btn-reset").addEventListener("click", async () => {
  const email = $("#f-email").value.trim();
  if (!email) { errEl.textContent = "Escribí tu email arriba y volvé a tocar este botón."; return; }
  try { await fb.resetPassword(email); toast("Te enviamos un email para cambiar la contraseña."); }
  catch (err) { showError(err); }
});

$("#btn-pending-out").addEventListener("click", async () => {
  await fb.logout();
  location.reload();
});

// Cuando hay usuario: aprobado → biblioteca, si no → pantalla de espera.
fb.onUser(async (user) => {
  if (!user) { hideLoading(); setBusy(false); return; }
  try {
    const hint = sessionStorage.getItem("nosso_name_hint") || "";
    const profile = await fb.ensureProfile(user, hint);
    sessionStorage.removeItem("nosso_name_hint");
    if (profile?.approved) return location.replace("biblioteca.html");
    $("#view-form").hidden = true;
    $("#view-pending").hidden = false;
    const first = (profile?.name || "").split(" ")[0];
    $("#pending-text").textContent = `${first ? `Hola ${first}. ` : ""}Un administrador tiene que aprobarte antes de que puedas ver el material. Volvé a entrar más tarde.`;
  } catch (err) {
    console.error(err);
    errEl.textContent = "No pudimos leer tu perfil. Revisá las reglas de Firestore.";
    setBusy(false);
  }
  hideLoading();
});

// Si Firebase no está configurado, no esperamos al estado de auth
if (!fb.isConfigured) hideLoading();
setMode("login");
