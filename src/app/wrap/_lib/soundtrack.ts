/**
 * The wrap's soundtrack: one original piece per chapter, cross-faded as you scroll.
 * The music is synthesised live in the browser (see ./score.ts), so there are no audio files to ship or license.
 */
export interface Track {
  /** Key into SCORES in ./score.ts. */
  id: string;
  title: string;
  artist: string;
  /** One-word description shown in the credits. */
  style: string;
  /** Two colours for the spinning disc in the player. */
  colors: [string, string];
}

export const SOUNDTRACK: Track[] = [
  { id: 'first-light', title: 'First Light', artist: 'Original score', style: 'Ambient', colors: ['#a78bfa', '#312e81'] },
  { id: 'doorsteps', title: 'Doorsteps', artist: 'Original score', style: 'Afro-pop', colors: ['#ffb547', '#ff4f7b'] },
  { id: 'on-a-roll', title: 'On a Roll', artist: 'Original score', style: 'Lo-fi', colors: ['#5ef2ff', '#c6ff4d'] },
  { id: 'purpose', title: 'Purpose', artist: 'Original score', style: 'Cinematic', colors: ['#f5d27a', '#7c3aed'] },
];
