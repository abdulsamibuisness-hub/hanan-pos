export type AppThemeId = 'classic' | 'emerald' | 'dark' | 'navy' | 'amber'

export interface AppThemeOption {
  id: AppThemeId
  label: string
  subtitle: string
  bgSwatch: string
  cardSwatch: string
  accentSwatch: string
}

export const APP_THEMES: AppThemeOption[] = [
  {
    id: 'classic',
    label: 'Hanan Classic',
    subtitle: 'Default Green & Cream',
    bgSwatch: '#F6F4EE',
    cardSwatch: '#FFFFFF',
    accentSwatch: '#146356',
  },
  {
    id: 'emerald',
    label: 'Digi Emerald',
    subtitle: 'Bold Emerald Header & Mint (No Black)',
    bgSwatch: '#E6F2EE',
    cardSwatch: '#FFFFFF',
    accentSwatch: '#008266',
  },
  {
    id: 'dark',
    label: 'Dark Mode',
    subtitle: 'Raat ke liye Soft Dark',
    bgSwatch: '#0F172A',
    cardSwatch: '#1E293B',
    accentSwatch: '#14B8A6',
  },
  {
    id: 'navy',
    label: 'Royal Navy',
    subtitle: 'Saaf Cool Blue',
    bgSwatch: '#EEF2F8',
    cardSwatch: '#FFFFFF',
    accentSwatch: '#1D4ED8',
  },
  {
    id: 'amber',
    label: 'Warm Gold',
    subtitle: 'Warm Ivory & Bronze',
    bgSwatch: '#FBF5EA',
    cardSwatch: '#FFFFFF',
    accentSwatch: '#B45309',
  },
]

const THEME_KEY = 'hanan_pos_theme_v1'

export function loadSavedTheme(): AppThemeId {
  try {
    const val = localStorage.getItem(THEME_KEY)
    if (
      val === 'classic' ||
      val === 'emerald' ||
      val === 'dark' ||
      val === 'navy' ||
      val === 'amber'
    ) {
      return val
    }
  } catch {
    // Ignore storage errors
  }
  return 'classic'
}

export function applyTheme(theme: AppThemeId): void {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = theme
  }
  try {
    localStorage.setItem(THEME_KEY, theme)
  } catch {
    // Ignore storage errors
  }
}
