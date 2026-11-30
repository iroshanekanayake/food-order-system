let installPrompt = null;
const installButton = document.getElementById("installAppButton");

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
  if (installButton) installButton.textContent = "📲 App එක Install කරන්න";
});

if (installButton) {
  installButton.addEventListener("click", async () => {
    if (installPrompt) {
      installPrompt.prompt();
      await installPrompt.userChoice;
      installPrompt = null;
      return;
    }
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    if (isIOS) {
      alert("iPhone එකේ Share බොත්තම ඔබා ‘Add to Home Screen’ තෝරන්න.");
    } else {
      alert("Chrome මෙනුව (⋮) විවෘත කර ‘Install app’ හෝ ‘Add to Home screen’ තෝරන්න.");
    }
  });
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js", { scope: "./" })
      .catch(error => console.warn("Service worker registration failed:", error));
  });
}
