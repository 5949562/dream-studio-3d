let toastTimer = null;

export function showToast(msg) {
  const box = document.getElementById('toast-box');
  if (!box) return;
  box.textContent = msg;
  box.style.opacity = '1';
  box.style.transform = 'translate(-50%, 0)';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    box.style.opacity = '0';
    box.style.transform = 'translate(-50%, -8px)';
  }, 2400);
}
