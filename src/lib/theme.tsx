import { createContext, useContext, useEffect, type ReactNode } from 'react';

export type Theme = 'light' | 'dark';

/** Since Dec 2026 the whole site has ONE look: the light "studio" palette (src/index.css). The old dark/light switch
 *  is gone; this provider only makes sure <html> carries it (index.html already sets it before first paint). */
function apply() {
  document.documentElement.dataset.theme = 'light';
  document.documentElement.classList.add('theme-studio');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#fafaf7');
}

const ThemeContext = createContext<{ theme: Theme; toggle: () => void }>({ theme: 'light', toggle: () => {} });

export function ThemeProvider({ children }: { children: ReactNode }) {
  useEffect(apply, []);
  return <ThemeContext.Provider value={{ theme: 'light', toggle: () => {} }}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
