/** Checkpoints are stable entry points, never serialized scene graphs. */
export const CHAPTERS = [
  'FIRST CONTACT',
  'BLACKOUT',
  'FALLEN DISTRICT',
  'LAST LAUNCH',
  'BREAKING ATMOSPHERE',
  'ORBITAL INTERCEPT',
  'TIDAL GAUNTLET',
  'ECLIPSE LINE',
  'TWO EARTHS',
  'RETURN TO EARTH',
  'NEON CITADEL',
  'GHOST PROTOCOL',
  'NEXUS PRIME',
];
export const LOADOUT = ['VK-7', 'ARC-12', 'HELIOS', 'NOVA', 'AEGIS BLADE'];
export const POWERS = ['Shield', 'Shockwave', 'Phase dash', 'Gravity field', 'Overdrive'];
export const LIMITS = [3, 4, 4, 6, 3, 4, 4, 4, 3, 5, 5, 5, 4];
export const FLIGHT_CHAPTER = 4;
export const ORBITAL_CHAPTER = 5;
export const SPACE_CHAPTERS = Object.freeze([6, 7]);
export const STABILISE_CHAPTER = 8;
export const FUTURE_CHAPTER = 9;
export const FINAL_CHAPTER = CHAPTERS.length - 1;

/**
 * Campaign metadata. `kind` selects the session class:
 * 'ground' (GameSession), 'flight' (FlightSession), 'orbital' (OrbitalSession),
 * 'space' (SpaceSession, Phase 3) or 'stabilise' (StabiliseSession, Phase 4).
 * `sector` selects the ground district built by City/Sectors.
 */
export const MISSIONS = Object.freeze([
  { id: 1, chapter: 0, name: 'FIRST CONTACT', phase: 'Phase 1', kind: 'ground', sector: 'campus', chapterLabel: 'FIRST CONTACT' },
  { id: 2, chapter: 1, name: 'BLACKOUT', phase: 'Phase 2B', kind: 'ground', sector: 'grid', chapterLabel: 'BLACKOUT' },
  { id: 3, chapter: 2, name: 'FALLEN DISTRICT', phase: 'Phase 2B', kind: 'ground', sector: 'wreck', chapterLabel: 'FALLEN DISTRICT' },
  { id: 4, chapter: 3, name: 'LAST LAUNCH', phase: 'Phase 2B', kind: 'ground', sector: 'launch', chapterLabel: 'LAST LAUNCH' },
  { id: 5, chapter: 4, name: 'BREAKING ATMOSPHERE', phase: 'Phase 2B', kind: 'flight', sector: 'flight', chapterLabel: 'BREAKING ATMOSPHERE' },
  { id: 6, chapter: 5, name: 'ORBITAL INTERCEPT', phase: 'Phase 3', kind: 'orbital', sector: 'orbital', altitude: 420000, chapterLabel: 'ORBITAL INTERCEPT' },
  { id: 7, chapter: 6, name: 'TIDAL GAUNTLET', phase: 'Phase 3', kind: 'space', sector: 'orbital', altitude: 460000, chapterLabel: 'TIDAL GAUNTLET' },
  { id: 8, chapter: 7, name: 'ECLIPSE LINE', phase: 'Phase 3', kind: 'space', sector: 'orbital', altitude: 510000, chapterLabel: 'ECLIPSE LINE' },
  { id: 9, chapter: 8, name: 'TWO EARTHS', phase: 'Phase 4', kind: 'stabilise', sector: 'orbit-2e', altitude: 520000, chapterLabel: 'TWO EARTHS' },
  { id: 10, chapter: 9, name: 'RETURN TO EARTH', phase: 'Phase 5', kind: 'ground', sector: 'neo-meridian', chapterLabel: 'RETURN TO EARTH' },
  { id: 11, chapter: 10, name: 'NEON CITADEL', phase: 'Phase 5', kind: 'ground', sector: 'neo-meridian', chapterLabel: 'NEON CITADEL' },
  { id: 12, chapter: 11, name: 'GHOST PROTOCOL', phase: 'Phase 5', kind: 'ground', sector: 'neo-core', chapterLabel: 'GHOST PROTOCOL' },
  { id: 13, chapter: 12, name: 'NEXUS PRIME', phase: 'Phase 5', kind: 'ground', sector: 'nexus', chapterLabel: 'NEXUS PRIME' },
].map(Object.freeze));

export function missionFor(chapter) {
  return MISSIONS[chapter] || null;
}

export function startPoint(chapter, waveIndex = 0) {
  return { chapter, waveIndex, health: 100, energy: 100, shield: 50, elapsed: 0,
    enemiesDefeated: 0, defeatedScore: 0 };
}

export function progress(raw = {}) {
  const scores = CHAPTERS.map((_, i) => {
    const n = raw.scores?.[i];
    return Number.isSafeInteger(n) && n > 0 ? n : 0;
  });
  // Pre-campaign victories unlock Blackout. Never treat them as a finished flight.
  if (!raw.campaign && raw.completed) scores[0] = Math.max(1, raw.bestScore || 1);
  let unlocked = 0;
  while (unlocked < FINAL_CHAPTER && scores[unlocked]) unlocked++;
  return {
    campaign: 1,
    scores,
    unlocked,
    weapons: LOADOUT.slice(),
    abilities: POWERS.slice(),
    // The final MK-II AEGIS-7 suit cosmetic is earned by clearing NEXUS PRIME.
    finalSuit: scores[FINAL_CHAPTER] > 0,
  };
}

export function recordVictory(save, chapter, score) {
  const state = progress(save);
  if (chapter > state.unlocked || !CHAPTERS[chapter]) throw Error('Locked mission');
  state.scores[chapter] = Math.max(1, state.scores[chapter], Math.floor(score));
  const final = chapter === FINAL_CHAPTER;
  return { ...save, ...progress(state), completed: final,
    bestScore: Math.max(save.bestScore || 0, score), checkpoint: final ? null : startPoint(chapter + 1) };
}

export function sectorId(chapter) {
  return missionFor(chapter)?.sector || 'campus';
}

/** True when a mission is one of the space-combat chapters (missions 07–08). */
export function isSpaceChapter(chapter) {
  return SPACE_CHAPTERS.includes(chapter);
}
