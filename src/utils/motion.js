/**
 * Motion language for the whole album.
 *
 * One place for durations and curves so every animation shares a feel:
 *  - things with mass arrive slowly (long ease-out) and never stop dead;
 *  - everything that swings (cover, leaf) eases in AND out, asymmetrically
 *    where air drag matters (a leaf lands slower than it lifts);
 *  - reveals use expo-out (fast start, long soft tail);
 *  - repeated actions (page flips) share one cadence, so the intro riffle is
 *    the same motion as a click.
 *
 * Seconds for GSAP, milliseconds for hand-rolled rAF loops (suffix Ms).
 */
export const MOTION = Object.freeze({
  intro: Object.freeze({
    rest: 0.3,
    // The album floats up off the desk: long ease-out, arrives gently.
    hoverAt: 0.3, hoverFor: 1.7, hoverEase: 'power3.out',
    lightFor: 1.7, lightEase: 'sine.inOut',
    // The cover starts while the album is still rising, then swings open.
    coverAt: 1.0, coverFor: 1.9, coverEase: 'power2.inOut',
    // Leaves turn at the same ~0.8s cadence as a click flip.
    cascadeAt: 2.9, cascadeFor: 2.4, cascadeEase: 'none',
    uiAt: 4.4, uiFor: 0.9, uiStagger: 0.12, uiEase: 'expo.out',
    hintFadeAt: 3.9, hintFadeFor: 0.5, hintEase: 'sine.out',
  }),
  wand: Object.freeze({
    appearEase: 'power3.out',
    drawEase: 'sine.inOut',
    sigilEase: 'power2.out',
    flashEase: 'expo.out',
    burstUpEase: 'expo.out',
    burstDownEase: 'power2.in',
    leaveEase: 'power2.in',
    ringFadeEase: 'sine.in',
  }),
  flip: Object.freeze({
    clickMs: 900,
    queuedMs: 520,
    // >1 makes the leaf lift quickly and land more slowly (air drag).
    landingBias: 1.12,
  }),
  tease: Object.freeze({
    attack: 12,
    decay: 6,
    // Below this the peel is released smoothly instead of popping to zero.
    snapBelow: 0.025,
  }),
  // Critically damped spring used when a drag is released (rad/s).
  springOmega: 11,
})

/** Monotone ease for a leaf's root rotation: smoothstep over a landing-biased clock. */
export function leafRotationEase(progress, bias = MOTION.flip.landingBias) {
  const p = Math.max(0, Math.min(1, progress))
  const warped = 1 - Math.pow(1 - p, bias)
  return warped * warped * (3 - 2 * warped)
}
