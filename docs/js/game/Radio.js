/**
 * INCURSION 2227 — in-engine radio / story beats.
 * Pure data + helpers (no DOM). Sessions emit radio lines through `onRadio`;
 * the UI renders them as captioned subtitles when captions are enabled.
 * All copy is original fiction written for this project.
 */
export const RADIO_SPEAKERS = Object.freeze({
  AEGIS: 'AEGIS-7',
  CMD: 'COMMAND',
  STRATOS: 'STRATOS-X1',
  NEXUS: 'NEXUS PRIME',
});

export const RADIO_LINES = Object.freeze({
  0: Object.freeze([
    Object.freeze({ who: 'CMD', text: 'Meridian HQ is under attack. Hold the plaza, AEGIS-7.' }),
    Object.freeze({ who: 'AEGIS', text: 'Defence network is hostile. Moving to intercept.' }),
  ]),
  1: Object.freeze([
    Object.freeze({ who: 'CMD', text: 'The grid is dark. Reconnect the relays one block at a time.' }),
    Object.freeze({ who: 'AEGIS', text: 'Drone patrols ahead. They are using the old service tunnels.' }),
  ]),
  2: Object.freeze([
    Object.freeze({ who: 'CMD', text: 'Fallen District is cut off. Reach the service unit before the Titan.' }),
    Object.freeze({ who: 'AEGIS', text: 'Viaduct is down. I will find another way through.' }),
  ]),
  3: Object.freeze([
    Object.freeze({ who: 'CMD', text: 'The launch base is compromised. ATLAS-9 is guarding the pad.' }),
    Object.freeze({ who: 'AEGIS', text: 'Then I take the pad back. STRATOS-X1 is my way out.' }),
  ]),
  4: Object.freeze([
    Object.freeze({ who: 'STRATOS', text: 'Engines online. Climb through the cloud deck to 32 klicks.' }),
    Object.freeze({ who: 'CMD', text: 'Interceptors inbound. Break them before they reach the launch corridor.' }),
  ]),
  5: Object.freeze([
    Object.freeze({ who: 'CMD', text: 'The carrier is in low orbit. Break the picket line and its shield nodes.' }),
    Object.freeze({ who: 'STRATOS', text: 'Cockpit clear. Going for the core.' }),
  ]),
  6: Object.freeze([
    Object.freeze({ who: 'CMD', text: 'Tidal Gauntlet ahead: Vipers, Wraiths, then Bastion batteries.' }),
    Object.freeze({ who: 'STRATOS', text: 'Weapons free. Cycling Pulse, Rail Lance and Arc Nova as needed.' }),
  ]),
  7: Object.freeze([
    Object.freeze({ who: 'CMD', text: 'ECLIPSE blocks the gateway. Break its batteries and generators, then fly inside.' }),
    Object.freeze({ who: 'STRATOS', text: 'Keep the lock steady. Full missile lock before you release.' }),
  ]),
  8: Object.freeze([
    Object.freeze({ who: 'CMD', text: 'Something is wrong with the sky. There are two Earths.' }),
    Object.freeze({ who: 'STRATOS', text: 'I read three rift anchors. Collect the carriers’ cores and charge all three.' }),
    Object.freeze({ who: 'CMD', text: 'Hold fire on each anchor. If the timer runs out, both worlds collapse.' }),
  ]),
  9: Object.freeze([
    Object.freeze({ who: 'CMD', text: 'The rift is closed. You are clear to re-enter — welcome home, AEGIS-7.' }),
    Object.freeze({ who: 'AEGIS', text: 'This is not the Meridian I left. The city is rebuilt, and the machines are newer.' }),
  ]),
  10: Object.freeze([
    Object.freeze({ who: 'AEGIS', text: 'Reaver frames and Bulwark shields. They are learning my patterns.' }),
    Object.freeze({ who: 'CMD', text: 'NEXUS PRIME is feeding them every encounter. Push to the citadel.' }),
  ]),
  11: Object.freeze([
    Object.freeze({ who: 'CMD', text: 'Ghost Protocol is live. The network is evacuating into the citadel core.' }),
    Object.freeze({ who: 'AEGIS', text: 'I will cut the signal at the source.' }),
  ]),
  12: Object.freeze([
    Object.freeze({ who: 'NEXUS', text: 'You are the variable I could not model, AEGIS-7.' }),
    Object.freeze({ who: 'CMD', text: 'NEXUS PRIME is exposed. Break its shields, armour and core — finish this.' }),
  ]),
});

export function radioLines(chapter) {
  return RADIO_LINES[chapter] || [];
}

export function radioLine(chapter, index = 0) {
  const lines = radioLines(chapter);
  if (!lines.length) return null;
  const line = lines[Math.max(0, Math.min(lines.length - 1, index))];
  return { who: RADIO_SPEAKERS[line.who] || line.who, text: line.text };
}

/** Formats a line for captions: "COMMAND — text". */
export function formatRadioLine(line) {
  if (!line) return '';
  return `${line.who}: ${line.text}`;
}
