import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Sparkles, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { validatePassword, validateUsername } from '../core/validation';

export function AuthModal() {
  const { auth, authModalOpen, setAuthModalOpen, loginAs, addUser, users } = useApp();
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [error, setError] = useState('');

  const forcedOpen = auth.requireLogin && !auth.currentUser;
  const isOpen = authModalOpen || forcedOpen;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanUser = username.trim();
    if (!cleanUser) {
      setError('请输入账号');
      return;
    }

    if (tab === 'login') {
      const existing = users.find((u) => u.user === cleanUser);
      if (!existing && auth.requireLogin) {
        setError('未找到该账号');
        return;
      }
      loginAs(cleanUser, existing?.role || 'admin');
      setPassword('');
      return;
    }

    const uErr = validateUsername(cleanUser);
    if (uErr) {
      setError(uErr);
      return;
    }
    const pErr = validatePassword(password);
    if (pErr) {
      setError(pErr);
      return;
    }
    if (password !== confirmPwd) {
      setError('两次输入的密码不一致');
      return;
    }
    const res = addUser(cleanUser, 'user');
    if (!res.ok) {
      setError(res.error || '注册失败');
      return;
    }
    loginAs(cleanUser, 'user');
    setPassword('');
    setConfirmPwd('');
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="账号登录与注册"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.93, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: 'spring', stiffness: 440, damping: 32 }}
            className="ios-overlay relative w-full max-w-[400px] p-7"
          >
            {!forcedOpen && (
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                aria-label="关闭"
                className="absolute top-4 right-4 flex h-8 w-8 items-center justify-center rounded-full bg-[var(--glass-track)] text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}

            <div className="mb-5 flex items-center gap-2.5">
              <span
                className="flex h-9 w-9 items-center justify-center rounded-[12px] text-white"
                style={{
                  background: 'linear-gradient(145deg, #3ba0ff 0%, #007aff 52%, #5856d6 100%)',
                }}
              >
                <Sparkles className="h-4 w-4" />
              </span>
              <span className="text-[18px] font-semibold tracking-tight text-[var(--fg)]">
                审校台
              </span>
            </div>

            <div className="ios-track relative mb-5 grid grid-cols-2 rounded-full p-1">
              {(['login', 'register'] as const).map((t) => {
                const on = tab === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setTab(t);
                      setError('');
                    }}
                    className={`relative z-10 h-8 rounded-full text-[13px] transition-colors cursor-pointer ${
                      on ? 'font-semibold text-[var(--fg)]' : 'font-medium text-[var(--fg-secondary)]'
                    }`}
                  >
                    {on && (
                      <motion.span
                        layoutId="ios-auth-tab"
                        transition={{ type: 'spring', stiffness: 480, damping: 34 }}
                        className="ios-thumb absolute inset-0 -z-10 rounded-full"
                      />
                    )}
                    <span>{t === 'login' ? '登录' : '注册'}</span>
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label htmlFor="auth-user" className="mb-1.5 block text-[12px] font-medium text-[var(--fg-secondary)]">
                  账号
                </label>
                <input
                  id="auth-user"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="admin"
                  autoComplete="username"
                  className="ios-field h-10 w-full px-3.5 text-[14px]"
                />
              </div>

              <div>
                <label htmlFor="auth-pwd" className="mb-1.5 block text-[12px] font-medium text-[var(--fg-secondary)]">
                  密码
                </label>
                <input
                  id="auth-pwd"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={tab === 'login' ? '输入密码' : '≥8 位，含字母与数字'}
                  autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                  className="ios-field h-10 w-full px-3.5 text-[14px]"
                />
              </div>

              {tab === 'register' && (
                <div>
                  <label htmlFor="auth-pwd2" className="mb-1.5 block text-[12px] font-medium text-[var(--fg-secondary)]">
                    确认密码
                  </label>
                  <input
                    id="auth-pwd2"
                    type="password"
                    value={confirmPwd}
                    onChange={(e) => setConfirmPwd(e.target.value)}
                    placeholder="再次输入密码"
                    autoComplete="new-password"
                    className="ios-field h-10 w-full px-3.5 text-[14px]"
                  />
                </div>
              )}

              {error && (
                <div role="alert" className="text-[12.5px] font-medium text-[var(--ios-red)]">
                  {error}
                </div>
              )}

              <motion.button
                type="submit"
                whileTap={{ scale: 0.97 }}
                className="ios-btn-primary mt-2 h-11 w-full rounded-full text-[14px] font-semibold cursor-pointer"
              >
                {tab === 'login' ? '登录' : '注册'}
              </motion.button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
