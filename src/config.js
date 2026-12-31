// Every tuning number in the game lives here.
export const CFG = {
  seed: 20261,

  lane: { min: -12, max: 12, shareSpan: 16, startX: -2.4 },

  camera: {
    dist: 9, height: 4.1, lookY: 1.5, lookAhead: 4,
    halfWidth: 6.5,        // world units from screen centre to edge, at the hero's depth
    maxVfov: 60, smooth: 5.5, shakeDecay: 6,
  },

  render: { maxPixelRatio: 1.5, minScale: 0.55, targetFps: 60, msaa: 4, warmShadow: 2048, darkShadow: 1024, seamWobble: 0.007 },

  chunk: { length: 24, ahead: 5, behind: 1, biomeEvery: 5, biomeBlend: 20 },

  // Seven heart stages. speed = forward, side = sideways, rate = strides per second.
  stages: [
    { id: 'dead',    min: 0,  speed: 0,    side: 0,   rate: 0 },
    { id: 'crawl',   min: 1,  speed: 0.7,  side: 1.4, rate: 0.75 },
    { id: 'stumble', min: 11, speed: 1.5,  side: 1.9, rate: 0.8 },
    { id: 'limp',    min: 26, speed: 1.8,  side: 2.2, rate: 0.85 },
    { id: 'slow',    min: 41, speed: 2.3,  side: 2.6, rate: 0.85 },
    { id: 'walk',    min: 56, speed: 3.3,  side: 3.3, rate: 1.05 },
    { id: 'jog',     min: 71, speed: 5.0,  side: 4.2, rate: 1.4 },
    { id: 'run',     min: 86, speed: 6.6,  side: 5.0, rate: 1.65 },
  ],
  stumble: { cycle: 4.6, fallAt: 0.40, downUntil: 0.68 }, // fractions of one stagger-fall-rise cycle
  stageBlend: 2.6,

  heart: {
    start: 100, max: 100,
    villainEvery: 20, villainMax: 12, drainPerVillain: 0.1,
    hitCost: 4, defeatGain: 10, clearGain: 100,
    respawn: 60, respawnVillains: 3,
  },

  peace: {
    start: 80, max: 100, combatDrain: 1.5, warmGain: 2, restGain: 4, newTalk: 25,
    whisper: 50, blur: 25, slowAttack: 0.6, // 0.6 = attacks 40% slower
  },

  armor: { speed: 6.2, side: 5.6, back: -0.6, minFactor: 0.6, formTime: 0.85, weakRiseTime: 1.7, weakBelow: 41, riseInvuln: 2.4, shockRadius: 6.5, shockStun: 2.2,
    // second wind: crossing while weak wounds the crowd and thins their attacks until he recovers
    shockDamage: 46, mercyBelow: 32, mercyAttackers: 1, mercyInvuln: 1.5, mercyLull: 3.2 },

  attack: {
    damage: [14, 14, 26], time: [0.36, 0.36, 0.52], hitAt: [0.38, 0.38, 0.45],
    range: [2.5, 2.5, 3.0], arc: [2.3, 2.3, 3.4], step: [1.1, 1.1, 1.7],
    comboWindow: 0.45, assist: 5, knock: [2.2, 2.2, 6], hitstop: [0.035, 0.035, 0.075],
  },
  dodge: { time: 0.46, invuln: 0.38, dist: 3.6, cooldown: 0.18 },
  hurt: { invuln: 0.7, stagger: 0.28 },

  villain: {
    evolve: [60, 120], evolveHealth: [1, 2, 3], evolveScale: [1, 1.16, 1.32],
    attackers: 2, attackersMany: 3,   // how many may swing at once (many = 8 or more on the field)
    waitNearX: 1.25, waitFarX: 6.5,
    types: {
      skitter: { hp: 28,  speed: 5.6, range: 2.4, wind: 0.5,  recover: 0.9, cool: 1.1, radius: 0.5,  reach: 1.25, weight: 5 },
      brute:   { hp: 84,  speed: 2.1, range: 2.6, wind: 1.05, recover: 1.3, cool: 1.8, radius: 0.95, reach: 2.5,  weight: 3 },
      wisp:    { hp: 40,  speed: 2.8, range: 8.5, wind: 0.85, recover: 1.0, cool: 2.1, radius: 0.5,  reach: 0,    weight: 3 },
      guilt:   { hp: 145, speed: 2.4, range: 3.4, wind: 0.95, recover: 1.2, cool: 1.5, radius: 1.0,  reach: 3.5,  weight: 0 },
      pile:    { hp: 135, speed: 1.9, range: 3.0, wind: 1.0,  recover: 1.3, cool: 1.5, radius: 1.1,  reach: 2.8,  weight: 0 },
      hollow:  { hp: 125, speed: 2.7, range: 6.0, wind: 1.0,  recover: 1.2, cool: 1.8, radius: 0.7,  reach: 0,    weight: 0 },
    },
    storyOrder: ['guilt', 'pile', 'hollow'], storyFirst: 3, storyEvery: 4, // 3rd, 7th, 11th arrival
    resist: 0.6, weakBonus: 1.9,     // story villains: damage before and after you learn the weakness
    boltSpeed: 7.5, boltLife: 2.4,
    pileAbsorb: { every: 7, time: 1.7, heal: 0.22, grow: 0.12, maxGrow: 0.6 },
    hollowPeaceDrain: 2.2, hollowRadius: 5,
  },
  ambush: { everyMin: 20, everyMax: 34, sizeMin: 2, sizeMax: 3, firstAfter: 14 }, // underworld natives, by distance walked

  gear: { letter: { finisher: 1.35 }, pen: { range: 1.18 }, candle: { peaceDrain: 0.5 } },

  people: { talkRange: 2.6, sitRange: 1.7, blipEvery: 2, textSpeed: 46 },

  music: {
    bpm: 88, lookahead: 0.18, tick: 40, slowest: 0.86, combatFade: 0.7, calmFade: 2.6,
    muffleHigh: 18000, muffleLow: 420, level: 0.85, warmTrim: 2.0, darkTrim: 0.68,
  },
  audio: { master: 0.8, music: 0.75, effects: 0.8, voices: 0.7 },
};

export function stageOf(heart) {
  if (heart <= 0) return 0;
  let k = 1;
  for (let i = 1; i < CFG.stages.length; i++) if (Math.ceil(heart) >= CFG.stages[i].min) k = i;
  return k;
}
