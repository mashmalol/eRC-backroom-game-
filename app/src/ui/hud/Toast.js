import { el } from '../dom.js';

export class Toasts {
  constructor(root) {
    this.root = root;
    this.root.className = 'toasts';
  }

  show(message, kind = '') {
    const node = el('div', { class: `toast${kind ? ` toast--${kind}` : ''}`, text: message });
    this.root.append(node);
    setTimeout(() => {
      node.style.transition = 'opacity .35s';
      node.style.opacity = '0';
      setTimeout(() => node.remove(), 400);
    }, kind === 'error' ? 6200 : 3600);
    return node;
  }

  clear() {
    this.root.replaceChildren();
  }
}
