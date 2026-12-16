/**
 * Rail and pendulum motion for the wardrobe. No three.js and no React in here,
 * so it can be tested by stepping it forward and checking where things land.
 */

export interface RailMotion {
  /** Position along the rail, in pieces. 2 means the third piece is centred. */
  offset: number;
  velocity: number;
  /** Piece the rail is heading for, or null while it coasts or is held. */
  target: number | null;
  held: boolean;
  /** Hanger angle and angular speed per piece, in radians. */
  swing: Float64Array;
  swingSpeed: Float64Array;
}

/** Pendulum frequency in rad/s, and how quickly it dies down. */
const SWING_RATE = 6.2;
const SWING_DAMPING = 0.13;
const MAX_SWING = 0.62;
/** Radians per second of swing for each piece/s² of rail acceleration. */
const SWING_COUPLING = 0.021;
const COAST_FRICTION = 2.6;
const SNAP_SPEED = 1.6;
const SNAP_STIFFNESS = 90;
/** How far past either end the rail can be pulled, in pieces. */
const OVERPULL = 0.45;
/** Longest physics step. Slow frames are split, so motion never explodes. */
const MAX_STEP = 1 / 120;

export function createRail(count: number, offset = 0): RailMotion {
  return {
    offset,
    velocity: 0,
    target: offset,
    held: false,
    swing: new Float64Array(count),
    swingSpeed: new Float64Array(count),
  };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const last = (rail: RailMotion) => Math.max(0, rail.swing.length - 1);

export function grab(rail: RailMotion): void {
  rail.held = true;
  rail.target = null;
  rail.velocity = 0;
}

/** Moves a held rail by `delta` pieces over `dt` seconds. */
export function drag(rail: RailMotion, delta: number, dt: number): void {
  const end = last(rail);
  const past = rail.offset < 0 ? -rail.offset : Math.max(0, rail.offset - end);
  // The further past the end, the less it gives.
  const next = clamp(rail.offset + delta * (1 - past / OVERPULL), -OVERPULL, end + OVERPULL);
  const speed = (next - rail.offset) / Math.max(dt, 1 / 240);
  push(rail, speed - rail.velocity);
  rail.velocity = rail.velocity * 0.4 + speed * 0.6;
  rail.offset = next;
}

export function release(rail: RailMotion): void {
  rail.held = false;
  rail.velocity = clamp(rail.velocity, -14, 14);
}

export function goTo(rail: RailMotion, index: number): void {
  rail.held = false;
  rail.target = clamp(Math.round(index), 0, last(rail));
}

function push(rail: RailMotion, speedChange: number): void {
  for (let i = 0; i < rail.swing.length; i++) {
    // Slightly different responses keep the row from moving like one object.
    const character = 1 + 0.16 * Math.sin(i * 2.4);
    rail.swingSpeed[i]! += clamp(speedChange, -20, 20) * SWING_COUPLING * SWING_RATE * character;
  }
}

/** Advances by `dt` seconds. Returns false once everything has settled. */
export function step(rail: RailMotion, dt: number, still = false): boolean {
  if (still) {
    if (!rail.held) {
      rail.offset = rail.target = clamp(rail.target ?? Math.round(rail.offset), 0, last(rail));
      rail.velocity = 0;
    }
    rail.swing.fill(0);
    rail.swingSpeed.fill(0);
    return rail.held;
  }
  let remaining = Math.min(dt, 0.1);
  while (remaining > 1e-6) {
    const h = Math.min(remaining, MAX_STEP);
    remaining -= h;
    advance(rail, h);
  }
  if (rail.held) return true;
  for (let i = 0; i < rail.swing.length; i++)
    if (Math.abs(rail.swing[i]!) > 0.0008 || Math.abs(rail.swingSpeed[i]!) > 0.004) return true;
  return rail.target === null || Math.abs(rail.target - rail.offset) > 0.0005 || Math.abs(rail.velocity) > 0.002;
}

function advance(rail: RailMotion, h: number): void {
  if (!rail.held) {
    const before = rail.velocity;
    const end = last(rail);
    if (rail.target === null) {
      rail.velocity *= Math.exp(-COAST_FRICTION * h);
      const outside = rail.offset < 0 || rail.offset > end;
      if (outside || Math.abs(rail.velocity) < SNAP_SPEED) {
        rail.target = clamp(Math.round(rail.offset + rail.velocity * 0.16), 0, end);
      }
    }
    if (rail.target !== null) {
      // Critically damped, so it arrives without a wobble of its own.
      const pull = SNAP_STIFFNESS * (rail.target - rail.offset) - 2 * Math.sqrt(SNAP_STIFFNESS) * rail.velocity;
      rail.velocity += pull * h;
    }
    rail.offset += rail.velocity * h;
    push(rail, rail.velocity - before);
  }
  for (let i = 0; i < rail.swing.length; i++) {
    const a = rail.swing[i]!;
    const v = rail.swingSpeed[i]!;
    const acceleration = -SWING_RATE * SWING_RATE * Math.sin(a) - 2 * SWING_DAMPING * SWING_RATE * v;
    const speed = v + acceleration * h;
    const angle = clamp(a + speed * h, -MAX_SWING, MAX_SWING);
    rail.swing[i] = angle;
    rail.swingSpeed[i] = Math.abs(angle) >= MAX_SWING ? 0 : speed;
  }
}

/** Exponential approach that behaves the same at 30 and 120 frames a second. */
export function approach(current: number, target: number, rate: number, dt: number): number {
  const next = target + (current - target) * Math.exp(-rate * dt);
  return Math.abs(next - target) < 0.0004 ? target : next;
}
