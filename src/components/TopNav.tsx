import { motion } from 'motion/react';
import {
  BarChart3,
  BookOpen,
  PenLine,
  Search,
  SlidersHorizontal,
  User,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { PageId } from '../types/review';
import { ThemeSwitcher } from './ThemeSwitcher';

const NAV_ITEMS: Array<{ id: PageId; label: string; icon: typeof PenLine }> = [
  { id: 'workbench', label: '工作台', icon: PenLine },
  { id: 'dashboard', label: '看板', icon: BarChart3 },
  { id: 'admin', label: '知识库', icon: BookOpen },
  { id: 'settings', label: '设置', icon: SlidersHorizontal },
];

export function TopNav() {
  const {
    page,
    setPage,
    auth,
    setAuthModalOpen,
    askConfirm,
    logout,
    setCommandOpen,
  } = useApp();

  const accountLabel =
    !auth.requireLogin || !auth.currentUser || auth.currentUser === 'anonymous'
      ? 'admin'
      : auth.currentUser;

  const handleAccountClick = () => {
    if (!auth.requireLogin || !auth.currentUser || auth.currentUser === 'anonymous') {
      setAuthModalOpen(true);
      return;
    }
    askConfirm({
      title: '退出登录',
      description: `当前账号「${auth.currentUser}」，退出后需重新登录。`,
      confirmLabel: '退出',
      danger: true,
      onConfirm: logout,
    });
  };

  return (
    <header className="ios-header-bar sticky top-0 z-40 w-full">
      <div className="mx-auto flex h-[68px] w-[min(1200px,calc(100%-24px))] items-center justify-between gap-2 sm:w-[min(1200px,calc(100%-32px))] sm:gap-4">
        {/* Zone 1: Clean Text-Only Brand */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          onClick={() => setPage('workbench')}
          aria-label="审校台"
          className="flex shrink-0 items-center py-1 text-[16.5px] font-semibold tracking-tight text-[var(--fg)] whitespace-nowrap cursor-pointer"
        >
          审校台
        </motion.button>

        {/* Zone 2: Outcrowd-Inspired Obsidian Floating Pill Dock with Spring White Lens */}
        <nav
          aria-label="主导航"
          className="ios-nav-dock relative flex h-[42px] items-center rounded-full p-1"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = page === item.id;
            return (
              <motion.button
                key={item.id}
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => setPage(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative z-10 flex h-[34px] shrink-0 items-center gap-1.5 rounded-full px-3.5 sm:px-4.5 text-[13px] sm:text-[13.5px] whitespace-nowrap cursor-pointer ${
                  active
                    ? 'font-semibold text-[var(--nav-dock-thumb-fg)]'
                    : 'font-medium text-[var(--nav-dock-fg)] hover:text-[var(--nav-dock-fg-hover)]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="ios-top-nav-lens"
                    transition={{ type: 'spring', stiffness: 480, damping: 34, mass: 0.8 }}
                    className="ios-nav-dock-thumb absolute inset-0 -z-10 rounded-full"
                  />
                )}
                <Icon
                  className="hidden md:block h-3.5 w-3.5"
                  strokeWidth={active ? 2.2 : 1.85}
                />
                <span>{item.label}</span>
              </motion.button>
            );
          })}
        </nav>

        {/* Zone 3: Spotlight Search, ThemeSwitcher & Account */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={() => setCommandOpen(true)}
            aria-label="快捷搜索 (Cmd/Ctrl + K)"
            title="快捷搜索 (⌘K / Ctrl+K)"
            className="ios-btn-glass hidden md:flex h-9 shrink-0 items-center gap-2 rounded-full px-3.5 text-[12.5px] text-[var(--fg-secondary)] hover:text-[var(--fg)] whitespace-nowrap cursor-pointer"
          >
            <Search className="h-3.5 w-3.5 text-[var(--fg-muted)]" strokeWidth={2} />
            <span>搜索</span>
            <span className="numeric-text text-[11px] text-[var(--fg-muted)]">⌘K</span>
          </motion.button>

          <ThemeSwitcher />

          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={handleAccountClick}
            aria-label={`账号：${accountLabel}`}
            className="ios-btn-glass hidden sm:flex h-9 shrink-0 items-center gap-2 rounded-full pl-1.5 pr-3 text-[13px] font-medium text-[var(--fg)] whitespace-nowrap cursor-pointer"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--glass-track)] text-[var(--fg)]">
              <User className="h-3.5 w-3.5" strokeWidth={2} />
            </span>
            <span className="max-w-[72px] truncate">{accountLabel}</span>
          </motion.button>
        </div>
      </div>
    </header>
  );
}
