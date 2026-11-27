/** Typed event bus plus a 10 Hz snapshot throttle between game and UI. */
export class Bridge {
  constructor() {
    this.listeners = new Set();
    this.lastPublish = 0;
    this.lastSnapshot = null;
  }

  subscribe(fn) {
    this.listeners.add(fn);
    if (this.lastSnapshot) fn(this.lastSnapshot);
    return () => this.listeners.delete(fn);
  }

  publish(snapshot, { force = false, now = performance.now(), interval = 100 } = {}) {
    if (!force && now - this.lastPublish < interval) return false;
    this.lastPublish = now;
    this.lastSnapshot = snapshot;
    for (const fn of this.listeners) fn(snapshot);
    return true;
  }

  get snapshot() {
    return this.lastSnapshot;
  }
}
