/**
 * INCURSION 2227 — difficulty presets (pure logic, no DOM or Three.js).
 * Difficulty scales incoming damage and enemy hull only; scores are unchanged
 * so leaderboards stay comparable. Standard preserves the Phase 1 balance.
 */
export const DIFFICULTIES = Object.freeze(['cadet', 'standard', 'veteran']);

export const DIFFICULTY_SPECS = Object.freeze({
  cadet: Object.freeze({ label: 'Cadet', damage: 0.7, enemyHp: 0.85, hint: 'Enemy damage −30%, enemy hull −15%' }),
  standard: Object.freeze({ label: 'Standard', damage: 1, enemyHp: 1, hint: 'The tuned baseline balance' }),
  veteran: Object.freeze({ label: 'Veteran', damage: 1.35, enemyHp: 1.2, hint: 'Enemy damage +35%, enemy hull +20%' }),
});

export function difficultySpec(value) {
  return DIFFICULTY_SPECS[value] || DIFFICULTY_SPECS.standard;
}

export function scaleIncoming(damage, value) {
  const safe = Math.max(0, Number(damage) || 0);
  return safe * difficultySpec(value).damage;
}

export function scaleEnemyHp(hp, value) {
  const safe = Math.max(1, Number(hp) || 1);
  return Math.max(1, Math.round(safe * difficultySpec(value).enemyHp));
}
