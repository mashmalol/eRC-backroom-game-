import { TIME, clamp } from '../config/game.js';

/**
 * The building only moves when you do.
 * World time drives entities and their animation. The run clock never reads it.
 */
export class TimeSystem {
  constructor() {
    this.scale = TIME.stillScale;
    this.worldDt = 0;
    this.flow = 0;
  }

  update(realDt, activity, standoff = false) {
    let target = TIME.stillScale + (1 - TIME.stillScale) * Math.pow(clamp(activity, 0, 1), TIME.exponent);
    // A frozen standoff is still a standoff: the entity does not fully stop.
    if (standoff) target = Math.max(target, 0.06);
    const rate = target > this.scale ? TIME.riseRate : TIME.fallRate;
    this.scale += (target - this.scale) * (1 - Math.exp(-rate * realDt));
    this.worldDt = realDt * this.scale;
    this.flow = clamp((this.scale - TIME.stillScale) / (1 - TIME.stillScale), 0, 1);
    return this.worldDt;
  }
}
