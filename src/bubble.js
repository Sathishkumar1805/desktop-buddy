'use strict';
window.desktopBuddy.onBubble(({ text, below }) => {
  document.getElementById('text').textContent = text;
  document.body.classList.toggle('below', below);
});
