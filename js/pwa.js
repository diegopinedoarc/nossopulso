// Instalación como app (PWA): registra el service worker y ofrece "Instalar app".
import { toast } from "./ui.js";

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch((err) => console.warn("sw:", err));
  });
}

const standalone =
  window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
const ua = navigator.userAgent;
const isIOS = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

let deferred = null;
const buttons = [];

function addButton(parent, before, cls) {
  if (!parent) return;
  const b = document.createElement("button");
  b.type = "button";
  b.className = cls;
  b.textContent = "Instalar app";
  b.style.display = "none";
  b.setAttribute("data-install", "");
  parent.insertBefore(b, before || null);
  buttons.push(b);
}

function setVisible(on) {
  buttons.forEach((b) => (b.style.display = on ? "" : "none"));
}

function init() {
  const menu = document.getElementById("acct-menu");
  addButton(menu, menu && menu.querySelector("[data-logout]"), "acct-item");
  const foot = document.querySelector(".side-foot");
  addButton(foot, foot && foot.querySelector("[data-logout]"), "btn btn-ghost btn-sm");

  if (standalone) return;
  if (isIOS) setVisible(true); // iOS no avisa: mostramos las instrucciones
  buttons.forEach((b) =>
    b.addEventListener("click", async () => {
      if (deferred) {
        deferred.prompt();
        try { await deferred.userChoice; } catch (_) {}
        deferred = null;
        setVisible(false);
      } else if (isIOS) {
        toast("En Safari tocá Compartir y elegí «Agregar a inicio»");
      } else {
        toast("Abrí el menú del navegador y elegí «Instalar app»");
      }
    })
  );
}

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferred = e;
  if (!standalone) setVisible(true);
});
window.addEventListener("appinstalled", () => {
  deferred = null;
  setVisible(false);
  toast("¡App instalada!");
});

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
else init();
