const installBar = document.getElementById("install-bar");
const installBtn = document.getElementById("install-btn");
let deferredPrompt = null;

function standalone() {
  return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
}

function showInstall(show) {
  if (!installBar) return;
  installBar.hidden = !show || standalone();
}

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredPrompt = event;
  showInstall(true);
});

window.addEventListener("appinstalled", () => {
  deferredPrompt = null;
  showInstall(false);
});

installBtn?.addEventListener("click", async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  showInstall(false);
});

if ("serviceWorker" in navigator && window.isSecureContext) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

showInstall(false);
