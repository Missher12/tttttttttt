import { motion } from 'motion/react';
import { Moon, Sun } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function ThemeSwitcher() {
  const { theme, toggleTheme } = useApp();
  const isDark = theme === 'dark';

  return (
    <motion.button
      type="button"
      role="switch"
      aria-checked={isDark}
      onClick={toggleTheme}
      whileTap={{ scale: 0.94 }}
      aria-label={isDark ? '切换至浅色主题' : '切换至深色主题'}
      title={isDark ? '切换至浅色主题' : '切换至深色主题'}
      className="ios-track relative inline-flex h-9 w-[64px] shrink-0 items-center rounded-full p-[3px] cursor-pointer"
    >
      <motion.span
        aria-hidden="true"
        className="ios-thumb pointer-events-none absolute top-[3px] bottom-[3px] left-[3px] w-[29px] rounded-full"
        animate={{ x: isDark ? 29 : 0 }}
        transition={{ type: 'spring', stiffness: 520, damping: 32, mass: 0.8 }}
      />
      <motion.span
        animate={{ rotate: isDark ? -30 : 0, scale: isDark ? 0.88 : 1 }}
        transition={{ type: 'spring', stiffness: 460, damping: 28 }}
        className={`relative z-10 flex h-full w-1/2 items-center justify-center transition-colors ${
          !isDark ? 'text-[var(--ios-orange)]' : 'text-[var(--fg-muted)]'
        }`}
      >
        <Sun className="h-3.5 w-3.5" strokeWidth={2.2} />
      </motion.span>
      <motion.span
        animate={{ rotate: isDark ? 0 : 30, scale: isDark ? 1 : 0.88 }}
        transition={{ type: 'spring', stiffness: 460, damping: 28 }}
        className={`relative z-10 flex h-full w-1/2 items-center justify-center transition-colors ${
          isDark ? 'text-[var(--ios-blue)]' : 'text-[var(--fg-muted)]'
        }`}
      >
        <Moon className="h-3.5 w-3.5" strokeWidth={2.2} />
      </motion.span>
    </motion.button>
  );
}
