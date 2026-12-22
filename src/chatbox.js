'use strict';
const message = document.getElementById('message');
const model = document.getElementById('model');

window.desktopBuddy.onChatOpen(({ hero, model: current, installed }) => {
  message.placeholder = `Say something to ${hero}…`;
  message.value = '';
  model.value = current;
  document.getElementById('models').replaceChildren(...installed.map((name) => {
    const option = document.createElement('option');
    option.value = name;
    return option;
  }));
  message.focus();
});

document.getElementById('box').addEventListener('submit', (event) => {
  event.preventDefault();
  const text = message.value.trim();
  if (!text) return;
  // The Model box commits on blur; make sure what is shown is what gets used.
  if (model.value.trim()) window.desktopBuddy.setChatModel(model.value.trim());
  window.desktopBuddy.sendChat(text);
});
model.addEventListener('change', () => window.desktopBuddy.setChatModel(model.value.trim()));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') window.desktopBuddy.closeChat();
});
