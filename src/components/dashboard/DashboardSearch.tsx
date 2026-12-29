import { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { useI18n } from '@/i18n/I18nProvider';
import { navItems } from './DashboardSidebar';

export function DashboardSearch({ activeTab, onNavigate }: {
  activeTab: string;
  onNavigate: (tab: string) => void;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const items = useMemo(() => navItems.map(item => {
    const key = `nav.${item.id}`;
    const translated = t(key);
    return { ...item, display: translated === key ? item.label : translated };
  }), [t]);
  const results = items.filter(item =>
    [item.display, item.label, item.id].some(value => value.toLowerCase().includes(query.trim().toLowerCase()))
  );

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen(previous => !previous);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  const changeOpen = (next: boolean) => {
    setOpen(next);
    if (!next) setQuery('');
  };

  return <>
    <button onClick={() => changeOpen(true)} aria-label={t('ui.searchPanels')}
      className="inline-flex items-center gap-2 rounded-md border border-border px-2.5 py-1.5 text-xs text-muted-foreground hover:text-foreground">
      <Search className="h-4 w-4" />
      <span className="hidden sm:inline">{t('ui.searchPanels')}</span>
      <kbd className="hidden md:inline rounded border border-border px-1 font-mono">Ctrl/⌘ K</kbd>
    </button>
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent className="max-w-md">
        <DialogTitle>{t('ui.searchPanels')}</DialogTitle>
        <DialogDescription>{t('ui.panelName')}</DialogDescription>
        <input autoFocus value={query} onChange={event => setQuery(event.target.value)}
          aria-label={t('ui.panelName')} placeholder={t('ui.searchPanels')}
          className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm" />
        <div className="max-h-72 overflow-y-auto space-y-1">
          {!results.length && <p role="status" className="p-3 text-sm text-muted-foreground">{t('ui.noPanels')}</p>}
          {results.map(item => <button key={item.id}
            onClick={() => { onNavigate(item.id); changeOpen(false); }}
            className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm hover:bg-secondary focus-visible:bg-secondary">
            <item.icon className="h-4 w-4" />
            <span>{item.display}</span>
            {activeTab === item.id && <span className="ml-auto text-xs text-muted-foreground">{t('ui.current')}</span>}
          </button>)}
        </div>
      </DialogContent>
    </Dialog>
  </>;
}
