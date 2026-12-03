import { el } from './dom.js';
import { SETTINGS_KEY, saveRuntimeChainConfig } from '../config/chain.js';
import { describeError } from '../economy/errors.js';
import { toRaw } from '../economy/format.js';
import { Hud } from './hud/Hud.js';
import { TouchControls } from './hud/TouchControls.js';
import { Toasts } from './hud/Toast.js';
import { detectTouch } from '../player/touch.js';
import { renderMenu, renderHowTo } from './screens/Menu.js';
import { renderBriefing } from './screens/Briefing.js';
import { renderPause } from './screens/Pause.js';
import { renderResults } from './screens/Results.js';
import { renderSettings } from './screens/Settings.js';
import { renderWallet } from './panels/WalletPanel.js';
import { renderVault } from './panels/VaultPanel.js';
import { renderContract } from './panels/ContractPanel.js';
import { renderBuy } from './panels/BuyPanel.js';
import { RUN } from '../config/game.js';

const DEFAULT_SETTINGS = {
  sensitivity: 0.0022,
  invertY: false,
  muted: false,
  reducedMotion: false,
  touchControls: detectTouch(),
};

function loadSettings() {
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export class App {
  constructor({ root, game, economy, bridge, store }) {
    this.root = root;
    this.game = game;
    this.economy = economy;
    this.bridge = bridge;
    this.store = store;
    this.settings = loadSettings();
    this.overlay = 'menu';
    this.mode = 'practice';
    this.duration = RUN.defaultDuration;
    this.busy = false;
    this.error = '';
    this.lastView = '';
    this.lastKey = '';
    this.snap = null;

    root.innerHTML = '';
    this.screenRoot = el('div', { class: 'screen-root' });
    this.hudRoot = el('div', { class: 'hud-root' });
    this.touchRoot = el('div', { class: 'touch-root' });
    this.toastRoot = el('div');
    root.append(this.screenRoot, this.hudRoot, this.touchRoot, this.toastRoot);
    this.hud = new Hud(this.hudRoot);
    this.touch = new TouchControls({
      input: game.input,
      onPause: () => this.game.pause(),
    });
    this.touchRoot.append(this.touch.root);
    this.toasts = new Toasts(this.toastRoot);

    bridge.subscribe((snap) => {
      this.snap = snap;
      store.set({ snap });
      this.hud.update(snap);
      const view = this.view(snap);
      if (view !== this.lastView) {
        this.lastView = view;
        this.render();
      } else if (view === 'menu' || view === 'briefing') {
        this.renderIfEconomyChanged();
      }
    });

    economy.subscribe((snap) => {
      store.set({ economy: snap });
      if (this.view(this.snap) !== 'playing') this.render();
    });

    this.applySettings();
    this.bindKeys();
    this.render();
  }

  view(snap) {
    const state = snap?.state || this.game.state;
    if (state === 'playing') return 'playing';
    if (state === 'results') return this.overlay === 'settings' ? 'settings' : 'results';
    if (this.overlay !== 'menu') return this.overlay;
    if (state === 'paused') return 'paused';
    return 'menu';
  }

  economySnapshot() {
    return this.economy.snapshot();
  }

  renderIfEconomyChanged() {
    const econ = this.economySnapshot();
    const key = `${econ.balance}:${econ.pending}:${econ.account}:${econ.mode}:${econ.liveConfigured}`;
    if (key !== this.lastKey) {
      this.lastKey = key;
      this.render();
    }
  }

  render() {
    const view = this.view(this.snap);
    const econ = this.economySnapshot();
    this.screenRoot.replaceChildren();
    this.screenRoot.className = `screen-root screen-root--${view}`;
    let node = null;
    if (view === 'menu') {
      node = renderMenu({
        economy: econ,
        onPractice: () => this.openBriefing('practice'),
        onLive: () => this.openLive(),
        onSettings: () => this.openOverlay('settings'),
        onWallet: () => this.openOverlay('wallet'),
        onContract: () => this.openOverlay('contract'),
        onHowTo: () => this.openOverlay('howto'),
        openRun: econ.mode === 'practice' && !!econ.run && !econ.run.settled,
        onAbandonOpen: () => this.abandonOpenRun(),
      });
    } else if (view === 'briefing') {
      node = renderBriefing({
        mode: this.mode,
        economy: econ,
        duration: this.duration,
        durationChoices: RUN.durations,
        onDuration: (d) => { this.duration = d; this.render(); },
        onStart: () => this.startRun(),
        onBack: () => this.openOverlay('menu'),
        error: this.error,
        busy: this.busy,
      });
    } else if (view === 'paused') {
      node = renderPause({
        mode: this.mode,
        onResume: () => this.game.resume(),
        onSettings: () => this.openOverlay('settings'),
        onAbandon: () => this.abandonRun(),
        onMenu: () => this.quitToMenu(),
        abandonNote: this.mode === 'live'
          ? 'Abandoning sends abandonRun. If the settle window is still open, settle instead to keep a chance at the reward.'
          : 'Abandoning ends the practice run and slashes the stake.',
      });
    } else if (view === 'results') {
      node = renderResults({
        snap: this.snap,
        busy: this.busy,
        onSettle: () => this.settleRun(),
        onClaim: () => this.claim(),
        onAbandon: () => this.abandonRun(),
        onMenu: () => this.quitToMenu(),
      });
    } else if (view === 'settings') {
      node = renderSettings({
        settings: this.settings,
        economy: econ,
        onBack: () => this.openOverlay('menu'),
        onChange: (patch) => this.changeSettings(patch),
        onResetPractice: () => this.resetPractice(),
        onWallet: () => this.openOverlay('wallet'),
        onVault: () => this.openOverlay('vault'),
        onContract: () => this.openOverlay('contract'),
      });
    } else if (view === 'wallet') {
      node = renderWallet({
        economy: econ,
        busy: this.busy,
        error: this.error,
        onBack: () => this.openOverlay('menu'),
        onConnect: () => this.connectWallet(),
        onBuy: () => this.openOverlay('buy'),
      });
    } else if (view === 'vault') {
      node = renderVault({ economy: econ, onBack: () => this.openOverlay('menu') });
    } else if (view === 'contract') {
      node = renderContract({
        economy: econ,
        error: this.error,
        onBack: () => this.openOverlay('menu'),
        onSave: (cfg) => this.saveContract(cfg),
      });
    } else if (view === 'buy') {
      node = renderBuy({
        economy: econ,
        busy: this.busy,
        error: this.error,
        onBack: () => this.openOverlay('menu'),
        onBuy: (amount) => this.buy(amount),
      });
    } else if (view === 'howto') {
      node = renderHowTo(() => this.openOverlay('menu'));
    }
    if (node) this.screenRoot.append(node);
    this.hud.setVisible(view === 'playing' || view === 'paused');
    this.touch.setVisible(view === 'playing' && !!this.settings.touchControls);
  }

  openOverlay(name) {
    this.overlay = name;
    this.error = '';
    this.render();
  }

  openBriefing(mode) {
    this.mode = mode;
    this.overlay = 'briefing';
    this.error = '';
    this.render();
  }

  async openLive() {
    const econ = this.economySnapshot();
    if (!econ.liveConfigured) {
      this.toasts.show('Live mode is not configured. Set the token and vault addresses first.', 'error');
      return;
    }
    if (!econ.account || econ.account === 'practice') {
      const ok = await this.connectWallet();
      if (!ok) return;
    }
    this.openBriefing('live');
  }

  async connectWallet() {
    this.busy = true;
    this.error = '';
    this.render();
    try {
      const account = await this.economy.connect();
      this.toasts.show(`Wallet connected: ${account.slice(0, 6)}…${account.slice(-4)}`, 'ok');
      this.busy = false;
      this.render();
      return true;
    } catch (err) {
      this.busy = false;
      this.error = describeError(err);
      this.toasts.show(this.error, 'error');
      this.render();
      return false;
    }
  }

  async startRun() {
    if (this.busy) return;
    this.busy = true;
    this.error = '';
    this.render();
    const result = await this.game.startRun(this.mode, this.duration);
    this.busy = false;
    if (!result.ok) {
      this.error = result.error;
      this.toasts.show(result.error, 'error');
      this.render();
      return;
    }
    this.overlay = 'menu';
    this.applySettingsToGame();
    this.render();
  }

  async settleRun() {
    if (this.busy) return;
    this.busy = true;
    this.error = '';
    this.render();
    const result = await this.game.settleRun();
    this.busy = false;
    if (!result.ok) this.toasts.show(result.error, 'error');
    else this.toasts.show('Run settled. Claim when you are ready.', 'ok');
    this.render();
  }

  async claim() {
    if (this.busy) return;
    this.busy = true;
    this.render();
    const result = await this.game.claim();
    this.busy = false;
    if (!result.ok) this.toasts.show(result.error, 'error');
    else this.toasts.show('Claimed.', 'ok');
    this.render();
  }

  async abandonRun() {
    if (!window.confirm('Abandon this run? The stake is slashed.')) return;
    const result = await this.game.abandonRun();
    if (!result.ok) {
      this.toasts.show(result.error, 'error');
      return;
    }
    this.game.quitToMenu();
    this.overlay = 'menu';
    this.render();
  }

  async abandonOpenRun() {
    if (this.busy) return;
    if (!window.confirm('Abandon the open practice run? Its stake is slashed.')) return;
    this.busy = true;
    try {
      await this.economy.abandon();
      await this.economy.refresh();
      this.toasts.show('Open practice run abandoned.', 'ok');
    } catch (err) {
      this.toasts.show(describeError(err), 'error');
    }
    this.busy = false;
    this.render();
  }

  quitToMenu() {
    if (this.snap?.state === 'playing' || this.snap?.state === 'paused' || this.snap?.state === 'results') {
      this.game.quitToMenu();
    }
    this.overlay = 'menu';
    this.error = '';
    this.render();
  }

  async buy(amountText) {
    if (this.busy) return;
    this.busy = true;
    this.error = '';
    this.render();
    try {
      const raw = toRaw(amountText);
      const quote = await this.economy.quoteBuy(raw);
      const eth = Number(quote.cost) / 1e18;
      if (!window.confirm(`Buy ${amountText} BACK for about ${eth.toFixed(6)} ETH (tax ${Number(quote.tax) / 1e18} ETH)?`)) {
        this.busy = false;
        this.render();
        return;
      }
      await this.economy.buy(raw, quote.cost);
      this.toasts.show('Purchase submitted.', 'ok');
      this.busy = false;
      this.render();
    } catch (err) {
      this.busy = false;
      this.error = describeError(err);
      this.toasts.show(this.error, 'error');
      this.render();
    }
  }

  saveContract(cfg) {
    const addr = (a) => !a || /^0x[0-9a-fA-F]{40}$/.test(a);
    if (!addr(cfg.tokenAddress) || !addr(cfg.vaultAddress)) {
      this.error = 'Addresses must be 0x-prefixed 40-hex values.';
      this.render();
      return;
    }
    saveRuntimeChainConfig(cfg);
    location.reload();
  }

  changeSettings(patch) {
    this.settings = { ...this.settings, ...patch };
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    this.applySettings();
    this.applySettingsToGame();
    this.render();
  }

  applySettings() {
    document.documentElement.classList.toggle('reduced-motion', !!this.settings.reducedMotion);
    document.documentElement.classList.toggle('touch-mode', !!this.settings.touchControls);
    this.game.audio.setMuted(!!this.settings.muted);
    this.game.muted = !!this.settings.muted;
  }

  applySettingsToGame() {
    const p = this.game.world?.player;
    if (p) {
      p.sensitivity = this.settings.sensitivity;
      p.invertY = this.settings.invertY;
    }
  }

  resetPractice() {
    if (!window.confirm('Reset the practice ledger? Balance, pending, caps, and reserve return to defaults.')) return;
    try {
      this.economy.resetPractice();
      this.toasts.show('Practice ledger reset.', 'ok');
      this.render();
    } catch (err) {
      this.toasts.show(describeError(err), 'error');
    }
  }

  bindKeys() {
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape') {
        const state = this.game.state;
        if (state === 'playing') {
          e.preventDefault();
          this.game.pause();
        } else if (state === 'paused') {
          if (this.overlay !== 'menu') this.openOverlay('menu');
          else this.game.resume();
        } else if (this.overlay !== 'menu') {
          this.openOverlay('menu');
        }
      }
    });
  }
}
