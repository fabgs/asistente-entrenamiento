import { reloadAppAsync } from 'expo';
import * as SecureStore from 'expo-secure-store';
import { Appearance } from 'react-native';
import { parseThemePreference, type ThemePreference } from '@/domain/palette';

/**
 * The theme (mode and accent, PLAN.md §8) is a preference of this phone: it is kept outside the
 * database, because `src/theme.ts` needs it before anything is drawn, when the database is not open
 * yet, and so a restored copy or a reset do not change how the app looks. The secure store is the
 * storage with a synchronous read that is already in the app.
 */
const THEME_ITEM = 'theme';
/** Set while the app restarts for its theme: the screen the next start opens again. */
const RETURN_ITEM = 'theme-return';

/** Read as the bundle loads; the default if there is none or the store cannot be read (tests). */
export function readThemePreference(): ThemePreference {
  try {
    return parseThemePreference(SecureStore.getItem(THEME_ITEM));
  } catch {
    return parseThemePreference(null);
  }
}

/**
 * Stores the theme and restarts the JavaScript of the app (about a second): every colour is read
 * once at start-up, so nothing can keep an old one. It comes back to Ajustes.
 */
export async function applyTheme(theme: ThemePreference): Promise<void> {
  SecureStore.setItem(THEME_ITEM, JSON.stringify(theme));
  SecureStore.setItem(RETURN_ITEM, '/ajustes');
  // «Sistema» (1.6.0): the fixed mode goes before the restart. Read right after taking it away, the
  // phone's mode still came as the old one (seen on Android), and the new start got it wrong.
  if (theme.mode === 'system') {
    Appearance.setColorScheme('auto');
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  await reloadAppAsync('Tema nuevo');
}

/** «Sistema» (1.6.0): the phone changed its mode; restarts to take it and comes back to `pathname`, a tab. */
export async function restartForSystemMode(pathname: string): Promise<void> {
  SecureStore.setItem(RETURN_ITEM, pathname);
  await reloadAppAsync('Modo del sistema');
}

/** The screen to open again, once, on the start that follows a restart for the theme. */
export function consumeThemeReturn(): string | null {
  try {
    const stored = SecureStore.getItem(RETURN_ITEM);
    if (stored === null) return null;
    void SecureStore.deleteItemAsync(RETURN_ITEM);
    // Before 1.6.0 it was always Ajustes, stored as '1'.
    return stored.startsWith('/') ? stored : '/ajustes';
  } catch {
    return null;
  }
}
