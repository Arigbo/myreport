import type { BibleStudent, MaterialType, StudySession } from './types';

export const MATERIAL_TYPES: { value: MaterialType; label: string }[] = [
  { value: 'book', label: 'Book' },
  { value: 'brochure', label: 'Brochure' },
  { value: 'bible', label: 'Bible' },
  { value: 'magazine', label: 'Magazine' },
  { value: 'tract', label: 'Tract' },
  { value: 'video', label: 'Video' },
  { value: 'other', label: 'Other' },
];

export const materialLabel = (type: MaterialType) => MATERIAL_TYPES.find(t => t.value === type)?.label ?? 'Other';

export const UNITS = ['Lesson', 'Chapter', 'Page', 'Section', 'Paragraph', 'Point', 'Verse'];

/** Common study publications, offered as suggestions (any title can be typed). */
export const SUGGESTED_TITLES: Partial<Record<MaterialType, string[]>> = {
  book: ['Enjoy Life Forever!', 'What Does the Bible Really Teach?', 'Draw Close to Jehovah', 'Imitate Their Faith'],
  brochure: ['Listen to God and Live Forever', 'Listen to God', 'Good News From God!', 'Was Life Created?'],
  bible: ['Bible reading'],
  magazine: ['The Watchtower', 'Awake!'],
  tract: ['What Is the Kingdom of God?', 'Would You Like to Know the Truth?'],
};

/** "Lesson 12 → 14", or "Lesson 12" when they stopped where they started. */
export function formatRange(s: Pick<StudySession, 'unit' | 'start' | 'stop'>): string {
  const start = s.start.trim();
  const stop = s.stop.trim();
  const unit = s.unit && s.unit !== 'Other' ? `${s.unit} ` : '';
  if (!stop || stop === start) return `${unit}${start}`;
  return `${unit}${start} → ${stop}`;
}

/** Newest first: by study date, then by when it was recorded. */
export function sortSessions(sessions: StudySession[] = []): StudySession[] {
  return [...sessions].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
}

export const latestSession = (student?: Pick<BibleStudent, 'sessions'>) => sortSessions(student?.sessions)[0];

export const newSessionId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
