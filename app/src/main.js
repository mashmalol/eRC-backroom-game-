import './styles/tokens.css';
import './styles/base.css';
import './styles/screens.css';
import { createStore } from './ui/store.js';
import { Bridge } from './game/Bridge.js';
import { EconomyFacade } from './economy/EconomyFacade.js';
import { Game } from './game/Game.js';
import { App } from './ui/App.js';

const boot = document.getElementById('boot');
const bootButton = document.getElementById('boot-start');
const canvas = document.getElementById('scene');
const uiRoot = document.getElementById('ui');

async function bootGame() {
  const store = createStore({ snap: null, economy: null });
  const economy = new EconomyFacade();
  await economy.init();

  let game;
  try {
    game = new Game({ canvas, economy, bridge: new Bridge() });
  } catch (err) {
    console.error(err);
    boot.innerHTML = '<div class="boot__mark">NO SIGNAL</div>'
      + '<div class="boot__sub">WebGL is unavailable in this browser.</div>';
    return;
  }

  const bridge = game.bridge;
  const app = new App({ root: uiRoot, game, economy, bridge, store });
  game.app = app;

  if (import.meta.env.DEV) {
    window.__game = game;
    window.__app = app;
    window.__economy = economy;
  }

  bootButton.disabled = false;
  bootButton.textContent = 'ENTER';

  bootButton.addEventListener('click', async () => {
    bootButton.disabled = true;
    await game.audio.start();
    game.audio.setMuted(app.settings.muted);
    boot.classList.add('boot--gone');
    setTimeout(() => boot.remove(), 500);
    canvas.focus();
  }, { once: true });

  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.warn('Service worker registration failed', err);
    });
  }
}

bootGame().catch((err) => {
  console.error(err);
  boot.innerHTML = `<div class="boot__mark">BOOT FAILED</div><div class="boot__sub">${String(err.message || err)}</div>`;
});
