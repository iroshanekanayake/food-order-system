// PWA update prompt: the user chooses when to activate the new app version.
const updateOverlay = document.getElementById('updateOverlay');
const applyUpdateButton = document.getElementById('applyUpdateButton');
const laterUpdateButton = document.getElementById('laterUpdateButton');
let waitingWorker = null;
let reloading = false;
let updateRequested = false;
let installPrompt = null;
const installButton = document.getElementById('installAppButton');

window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installPrompt = event;
  if (installButton) installButton.hidden = false;
});
if (installButton) {
  installButton.addEventListener('click', async () => {
    if (installPrompt) {
      installPrompt.prompt();
      await installPrompt.userChoice;
      installPrompt = null;
      return;
    }
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    alert(isIOS ? "iPhone එකේ Share බොත්තම ඔබා ‘Add to Home Screen’ තෝරන්න." : "Chrome මෙනුව (⋮) විවෘත කර ‘Install app’ හෝ ‘Add to Home screen’ තෝරන්න.");
  });
}

function showUpdate(worker) {
  waitingWorker = worker;
  if (updateOverlay) updateOverlay.hidden = false;
}

if (applyUpdateButton) {
  applyUpdateButton.addEventListener('click', () => {
    if (!waitingWorker) return;
    updateRequested = true;
    applyUpdateButton.disabled = true;
    applyUpdateButton.textContent = 'Update වෙමින්...';
    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
  });
}
if (laterUpdateButton) laterUpdateButton.addEventListener('click', () => {
  if (updateOverlay) updateOverlay.hidden = true;
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register('./service-worker.js', {
        scope: './', updateViaCache: 'none'
      });

      if (registration.waiting && navigator.serviceWorker.controller) showUpdate(registration.waiting);

      registration.addEventListener('updatefound', () => {
        const newWorker = registration.installing;
        if (!newWorker) return;
        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) showUpdate(newWorker);
        });
      });

      // Ask the server for the latest service worker whenever the app is opened.
      await registration.update().catch(() => {});
    } catch (error) {
      console.warn('Service worker registration/update failed:', error);
    }
  });

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!updateRequested || reloading) return;
    reloading = true;
    window.location.reload();
  });
}
