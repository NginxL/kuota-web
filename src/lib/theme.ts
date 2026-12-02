export type AccentId = 'mint' | 'blue' | 'violet' | 'amber' | 'rose';

export interface AccentTheme {
  id: AccentId;
  label: string;
  hex: string;
  hoverHex: string;
  logoHueRotate: number;
}

export const ACCENT_THEMES: Record<AccentId, AccentTheme> = {
  mint: {
    id: 'mint',
    label: 'Menta',
    hex: '#10B981',
    hoverHex: '#34D399',
    logoHueRotate: 0,
  },
  blue: {
    id: 'blue',
    label: 'Azul',
    hex: '#3B82F6',
    hoverHex: '#60A5FA',
    logoHueRotate: -32,
  },
  violet: {
    id: 'violet',
    label: 'Violeta',
    hex: '#8B5CF6',
    hoverHex: '#A78BFA',
    logoHueRotate: 92,
  },
  amber: {
    id: 'amber',
    label: 'Ámbar',
    hex: '#F59E0B',
    hoverHex: '#FBBF24',
    logoHueRotate: -138,
  },
  rose: {
    id: 'rose',
    label: 'Rosa',
    hex: '#EC4899',
    hoverHex: '#F472B6',
    logoHueRotate: 148,
  },
};

const STORAGE_KEY = 'kuota_accent_theme';

export function loadSavedAccent(): AccentId {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) as AccentId | null;
    if (saved && saved in ACCENT_THEMES) return saved;
  } catch {
    // ignore storage errors
  }
  return 'mint';
}

export function saveAccent(accent: AccentId): void {
  try {
    localStorage.setItem(STORAGE_KEY, accent);
  } catch {
    // ignore storage errors
  }
}
