'use strict';
const address = document.getElementById('address');
const error = document.getElementById('error');

window.desktopBuddy.onPromptOpen(({ current, isLocal }) => {
  address.value = isLocal ? '' : current;
  address.placeholder = 'this computer (localhost:11434)';
  address.focus();
});
window.desktopBuddy.onPromptError((text) => { error.textContent = text; });
document.getElementById('form').addEventListener('submit', (event) => {
  event.preventDefault();
  error.textContent = '';
  window.desktopBuddy.submitPrompt(address.value.trim());
});
document.getElementById('cancel').addEventListener('click', () => window.desktopBuddy.submitPrompt(null));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') window.desktopBuddy.submitPrompt(null);
});
