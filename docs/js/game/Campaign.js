/** Checkpoints are stable entry points, never serialized scene graphs. */
export const CHAPTERS = [
  'FIRST CONTACT', 'BLACKOUT', 'FALLEN DISTRICT', 'LAST LAUNCH', 'BREAKING ATMOSPHERE', 'ORBITAL INTERCEPT',
];
export const LOADOUT = ['VK-7', 'ARC-12', 'HELIOS', 'NOVA', 'AEGIS BLADE'];
export const POWERS = ['Shield','Shockwave','Phase dash','Gravity field','Overdrive'];
export const LIMITS = [3, 4, 4, 6, 3, 4];
export const FLIGHT_CHAPTER = 4;
export const ORBITAL_CHAPTER = 5;
export const FINAL_CHAPTER = CHAPTERS.length - 1;

export function startPoint(chapter, waveIndex = 0) {
  return { chapter, waveIndex, health:100, energy:100, shield:50, elapsed:0,
    enemiesDefeated:0, defeatedScore:0 };
}

export function progress(raw = {}) {
  const scores = CHAPTERS.map((_,i) => {
    const n = raw.scores?.[i];
    return Number.isSafeInteger(n) && n > 0 ? n : 0;
  });
  // Pre-campaign victories unlock Blackout. Never treat them as a finished flight.
  if (!raw.campaign && raw.completed) scores[0] = Math.max(1,raw.bestScore || 1);
  let unlocked = 0;
  while (unlocked < FINAL_CHAPTER && scores[unlocked]) unlocked++;
  return {campaign:1, scores, unlocked, weapons:LOADOUT.slice(), abilities:POWERS.slice()};
}

export function recordVictory(save, chapter, score) {
  const state = progress(save);
  if (chapter > state.unlocked || !CHAPTERS[chapter]) throw Error('Locked mission');
  state.scores[chapter] = Math.max(1,state.scores[chapter],Math.floor(score));
  const final = chapter === FINAL_CHAPTER;
  return {...save,...progress(state), completed:final,
    bestScore:Math.max(save.bestScore || 0,score), checkpoint:final ? null : startPoint(chapter+1)};
}

export function sectorId(chapter) {
  return ['campus','grid','wreck','launch','flight','orbital'][chapter];
}
