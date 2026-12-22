import { createContext, useContext, useState, useLayoutEffect } from 'react'

const ThemeContext = createContext()

const KEY = 'aurora-theme'

function storedTheme() {
  try { return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light' } catch { return 'light' }
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(storedTheme)

  useLayoutEffect(() => {
    document.body.setAttribute('data-theme', theme)
    try { localStorage.setItem(KEY, theme) } catch { /* Speicher gesperrt */ }
  }, [theme])

  const toggleTheme = () => setTheme(t => (t === 'light' ? 'dark' : 'light'))

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export const useTheme = () => useContext(ThemeContext)
