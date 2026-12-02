import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, BookOpen, Compass, FileText, Search, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  buildCommandItems,
  filterCommandItems,
  type CommandItem,
} from '../core/commandSearch';

export function CommandPalette() {
  const {
    commandOpen,
    setCommandOpen,
    setPage,
    historyItems,
    usageRecords,
    rules,
    openDocumentInWorkbench,
    openRuleSearchInAdmin,
  } = useApp();

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      } else if (e.key === 'Escape' && commandOpen) {
        e.preventDefault();
        setCommandOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commandOpen, setCommandOpen]);

  useEffect(() => {
    if (commandOpen) {
      setQuery('');
      setSelectedIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [commandOpen]);

  const allItems = useMemo(
    () => buildCommandItems(historyItems, usageRecords, rules),
    [historyItems, usageRecords, rules]
  );

  const results = useMemo(() => filterCommandItems(allItems, query), [allItems, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  const executeItem = (item: CommandItem) => {
    setCommandOpen(false);
    if (item.kind === 'document' && item.historyResult) {
      openDocumentInWorkbench(item.historyResult);
      return;
    }
    if (item.kind === 'rule' && item.rulePattern) {
      openRuleSearchInAdmin(item.rulePattern);
      return;
    }
    setPage(item.targetPage);
  };

  const grouped = {
    view: results.filter((r) => r.kind === 'view'),
    document: results.filter((r) => r.kind === 'document'),
    rule: results.filter((r) => r.kind === 'rule'),
  };

  const flatOrder = [...grouped.view, ...grouped.document, ...grouped.rule];

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (flatOrder.length ? (prev + 1) % flatOrder.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) =>
        flatOrder.length ? (prev - 1 + flatOrder.length) % flatOrder.length : 0
      );
    } else if (e.key === 'Enter' && flatOrder[selectedIndex]) {
      e.preventDefault();
      executeItem(flatOrder[selectedIndex]);
    }
  };

  const renderGroup = (label: string, items: CommandItem[]) => {
    if (items.length === 0) return null;
    return (
      <div className="py-1.5">
        <div className="px-4 py-1 text-[11.5px] font-medium text-[var(--fg-muted)]">
          {label}
        </div>
        {items.map((item) => {
          const idx = flatOrder.findIndex((f) => f.id === item.id);
          const isSelected = idx === selectedIndex;
          const iconBg =
            item.kind === 'view'
              ? 'bg-[var(--ios-blue-soft)] text-[var(--ios-blue)]'
              : item.kind === 'document'
                ? 'bg-[var(--ios-indigo-soft)] text-[var(--ios-indigo)]'
                : 'bg-[var(--ios-orange-soft)] text-[var(--ios-orange)]';

          return (
            <motion.button
              key={item.id}
              type="button"
              whileTap={{ scale: 0.99 }}
              onMouseEnter={() => setSelectedIndex(idx)}
              onClick={() => executeItem(item)}
              className={`mx-2 flex w-[calc(100%-16px)] items-center justify-between gap-3 rounded-[14px] px-3 py-2.5 text-left transition-colors cursor-pointer ${
                isSelected ? 'bg-[var(--ios-blue-soft)]' : 'hover:bg-[var(--glass-hover)]'
              }`}
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] ${iconBg}`}>
                  {item.kind === 'view' ? (
                    <Compass className="h-4 w-4" strokeWidth={2} />
                  ) : item.kind === 'document' ? (
                    <FileText className="h-4 w-4" strokeWidth={2} />
                  ) : (
                    <BookOpen className="h-4 w-4" strokeWidth={2} />
                  )}
                </span>
                <div className="min-w-0">
                  <div className="truncate text-[13.5px] font-medium text-[var(--fg)]">
                    {item.title}
                  </div>
                  <div className="numeric-text truncate text-[12px] text-[var(--fg-muted)]">
                    {item.subtitle}
                  </div>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {item.meta && (
                  <span className="numeric-text text-[12px] text-[var(--fg-muted)]">
                    {item.meta}
                  </span>
                )}
                <ArrowRight
                  className={`h-3.5 w-3.5 transition-all ${
                    isSelected
                      ? 'translate-x-0 text-[var(--ios-blue)] opacity-100'
                      : '-translate-x-1 opacity-0'
                  }`}
                />
              </div>
            </motion.button>
          );
        })}
      </div>
    );
  };

  return (
    <AnimatePresence>
      {commandOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/28 px-4 pt-[13vh] backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="全局快捷搜索"
          onClick={() => setCommandOpen(false)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: -14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -10 }}
            transition={{ type: 'spring', stiffness: 460, damping: 32, mass: 0.8 }}
            className="ios-overlay w-full max-w-[580px] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b ios-divider px-4 py-3.5">
              <Search className="h-4 w-4 shrink-0 text-[var(--ios-blue)]" strokeWidth={2.2} />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="搜索页面、稿件或规则…"
                aria-label="搜索页面、最近稿件或审校规则"
                className="w-full bg-transparent text-[15px] text-[var(--fg)] placeholder:text-[var(--fg-muted)] focus:outline-none focus-visible:outline-none"
              />
              <button
                type="button"
                onClick={() => setCommandOpen(false)}
                aria-label="关闭搜索"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--glass-track)] text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="max-h-[380px] overflow-y-auto py-1">
              {flatOrder.length === 0 ? (
                <div className="py-12 text-center text-[13.5px] text-[var(--fg-muted)]">
                  无匹配项
                </div>
              ) : (
                <>
                  {renderGroup('页面', grouped.view)}
                  {renderGroup('最近稿件', grouped.document)}
                  {renderGroup('知识库', grouped.rule)}
                </>
              )}
            </div>

            <div className="flex items-center justify-between border-t ios-divider px-4 py-2.5 text-[11.5px] text-[var(--fg-muted)]">
              <span>↑↓ 选择 · Enter 打开</span>
              <span>Esc 关闭</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
