import { MotionConfig, motion } from 'motion/react';
import { AppProvider, useApp } from './context/AppContext';
import { TopNav } from './components/TopNav';
import { ConfirmDialog } from './components/ConfirmDialog';
import { AuthModal } from './components/AuthModal';
import { CommandPalette } from './components/CommandPalette';
import { WorkbenchPage } from './pages/WorkbenchPage';
import { DashboardPage } from './pages/DashboardPage';
import { KnowledgeBasePage } from './pages/KnowledgeBasePage';
import { SettingsPage } from './pages/SettingsPage';

function AppShell() {
  const { page } = useApp();

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen text-[var(--fg)]">
        <div className="ios-wallpaper" aria-hidden="true" />
        <TopNav />
        <main className="relative">
          <motion.div
            key={page}
            initial={{ opacity: 0, y: 8, scale: 0.994 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 460, damping: 34, mass: 0.65 }}
          >
            {page === 'workbench' && <WorkbenchPage />}
            {page === 'dashboard' && <DashboardPage />}
            {page === 'admin' && <KnowledgeBasePage />}
            {page === 'settings' && <SettingsPage />}
          </motion.div>
        </main>
        <CommandPalette />
        <ConfirmDialog />
        <AuthModal />
      </div>
    </MotionConfig>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
