import { useState, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Flame, LayoutDashboard, MapPin, Truck, Bell, MessageSquare, ShieldAlert, Activity, ChevronLeft, ChevronRight, Camera, ShieldCheck, Building, FileText, Navigation, Phone, PhoneCall, Siren, ArrowLeft, LifeBuoy, Users, ClipboardCheck, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useI18n } from '@/i18n/I18nProvider';

type NavItem = { id: string; label: string; icon: React.ElementType; badge?: number };

const navItems: NavItem[] = [
  { id: 'overview', label: 'Command Center', icon: LayoutDashboard },
  { id: 'trusted-feed', label: 'Authorized Incident Feed', icon: ShieldCheck },
  { id: 'building-risk', label: 'Building Risk Intelligence', icon: Building },
  { id: 'sos', label: 'SOS Alerts', icon: Siren },
  { id: 'detection', label: 'Fire Detection', icon: Camera },
  { id: 'incidents', label: 'Incidents', icon: ShieldAlert },
  { id: 'duplicate-review', label: 'Duplicate Review', icon: ClipboardCheck },
  { id: 'location', label: 'Location Intel', icon: Navigation },
  { id: 'map', label: 'Map Preview', icon: MapPin },
  { id: 'stations', label: 'Fire Stations', icon: Building },
  { id: 'proximity', label: 'Nearby Services', icon: LifeBuoy },
  { id: 'dispatch', label: 'Dispatch UI Preview', icon: ClipboardCheck },
  { id: 'vehicles', label: 'Fleet UI Preview', icon: Truck },
  { id: 'callers', label: 'Caller UI Preview', icon: Phone },
  { id: 'tollfree', label: 'Contact UI Preview', icon: PhoneCall },
  { id: 'history', label: 'Incident Logs', icon: FileText },
  { id: 'notifications', label: 'Alerts', icon: Bell, badge: 3 },
  { id: 'chat', label: 'AI Assistant', icon: MessageSquare },
  { id: 'safety', label: 'Safety Guide', icon: Activity },
  { id: 'contacts', label: 'Emergency Contacts', icon: Users },
  { id: 'staff', label: 'Staff Access', icon: ShieldCheck },
];

export function DashboardSidebar({ activeTab, onTabChange, citySelector }: {
  activeTab: string;
  onTabChange: (tab: string) => void;
  citySelector?: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const { t } = useI18n();

  return (
    <aside className={cn(
      'flex flex-col bg-sidebar border-r border-sidebar-border transition-all duration-300 relative',
      collapsed ? 'w-16' : 'w-60'
    )}>
      <div className="flex items-center gap-3 p-4 border-b border-sidebar-border">
        <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-primary/20 glow-red flex-shrink-0">
          <Flame className="w-5 h-5 text-primary" />
        </div>
        {!collapsed && (
          <div className="flex flex-col">
            <span className="text-sm font-bold text-foreground tracking-tight">FIREBUDDY</span>
            <span className="text-[10px] font-mono text-muted-foreground tracking-widest">DEMO INTERFACE</span>
          </div>
        )}
      </div>
      {!collapsed && (
        <div className="px-3 py-2 border-b border-sidebar-border">
          <Link to="/citizen" className="flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground">
            <ArrowLeft className="w-3 h-3" /> Citizen information portal
          </Link>
        </div>
      )}
      {!collapsed && citySelector && (
        <div className="px-3 py-2 border-b border-sidebar-border">{citySelector}</div>
      )}
      <nav className="flex-1 p-2 space-y-0.5 mt-2 overflow-y-auto">
        {navItems.map(item => (
          <button key={item.id} onClick={() => onTabChange(item.id)} aria-label={item.label}
            aria-current={activeTab === item.id ? 'page' : undefined}
            className={cn('w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-all duration-200',
              activeTab === item.id ? 'bg-primary/15 text-primary font-semibold' : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground')}>
            <item.icon className={cn('w-4 h-4 flex-shrink-0', activeTab === item.id && 'text-primary')} />
            {!collapsed && <span className="truncate">{['map', 'dispatch', 'vehicles', 'callers', 'tollfree', 'building-risk', 'duplicate-review'].includes(item.id) ? item.label : t(`nav.${item.id}`)}</span>}
            {item.badge && !collapsed && <span className="ml-auto flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">{item.badge}</span>}
          </button>
        ))}
      </nav>
      <div className="p-2 border-t border-sidebar-border">
        <div className={cn('flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-500/10', !collapsed && 'justify-between')}>
          <div className="flex items-center gap-2"><span className="relative flex h-2 w-2 rounded-full bg-amber-400" />{!collapsed && <span className="text-xs font-mono text-amber-300">DEMO ONLY</span>}</div>
        </div>
      </div>
      <button type="button" aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'} aria-expanded={!collapsed}
        onClick={() => setCollapsed(!collapsed)}
        className="absolute -right-3 top-20 w-6 h-6 rounded-full bg-secondary border border-border flex items-center justify-center hover:bg-muted transition-colors z-10">
        {collapsed ? <ChevronRight className="w-3 h-3" /> : <ChevronLeft className="w-3 h-3" />}
      </button>
    </aside>
  );
}
