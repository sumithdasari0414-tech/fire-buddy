import { Component, lazy, Suspense, useState, useCallback, useEffect, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { DashboardSidebar } from '@/components/dashboard/DashboardSidebar';
import { DashboardSearch } from '@/components/dashboard/DashboardSearch';
import { CommandOverview } from '@/components/dashboard/CommandOverview';
import { MapWorkspace } from '@/components/dashboard/MapWorkspace';
import { CitySelector } from '@/components/dashboard/CitySelector';
import { LanguageSelector } from '@/components/LanguageSelector';
import { ConnectionStatusBanner } from '@/components/dashboard/ConnectionStatusBanner';
import { FirmsStatusBar } from '@/components/dashboard/FirmsStatusBar';
import { setCurrentCity, getCurrentCity, indianCities, CityKey } from '@/data/mockData';

const IncidentPanel = lazy(() => import('@/components/dashboard/IncidentPanel').then(m => ({ default: m.IncidentPanel })));
const VehicleTracker = lazy(() => import('@/components/dashboard/VehicleTracker').then(m => ({ default: m.VehicleTracker })));
const NotificationCenter = lazy(() => import('@/components/dashboard/NotificationCenter').then(m => ({ default: m.NotificationCenter })));
const EmergencyChat = lazy(() => import('@/components/dashboard/EmergencyChat').then(m => ({ default: m.EmergencyChat })));
const SafetyGuide = lazy(() => import('@/components/dashboard/SafetyGuide').then(m => ({ default: m.SafetyGuide })));
const FireDetectionPanel = lazy(() => import('@/components/dashboard/FireDetectionPanel').then(m => ({ default: m.FireDetectionPanel })));
const NearestStationsPanel = lazy(() => import('@/components/dashboard/NearestStationsPanel').then(m => ({ default: m.NearestStationsPanel })));
const EmergencyResponsePanel = lazy(() => import('@/components/dashboard/EmergencyResponsePanel').then(m => ({ default: m.EmergencyResponsePanel })));
const IncidentHistoryPanel = lazy(() => import('@/components/dashboard/IncidentHistoryPanel').then(m => ({ default: m.IncidentHistoryPanel })));
const LocationPanel = lazy(() => import('@/components/dashboard/LocationPanel').then(m => ({ default: m.LocationPanel })));
const CallerTrackingPanel = lazy(() => import('@/components/dashboard/CallerTrackingPanel').then(m => ({ default: m.CallerTrackingPanel })));
const TollFreeCenter = lazy(() => import('@/components/dashboard/TollFreeCenter').then(m => ({ default: m.TollFreeCenter })));
const SosAlertsPanel = lazy(() => import('@/components/dashboard/SosAlertsPanel').then(m => ({ default: m.SosAlertsPanel })));
const EmergencyContactsPanel = lazy(() => import('@/components/dashboard/EmergencyContactsPanel').then(m => ({ default: m.EmergencyContactsPanel })));
const DispatcherConsole = lazy(() => import('@/components/dashboard/DispatcherConsole').then(m => ({ default: m.DispatcherConsole })));
const StaffAccessPanel = lazy(() => import('@/components/dashboard/StaffAccessPanel').then(m => ({ default: m.StaffAccessPanel })));

const dashboardViews = new Set([
  'overview', 'sos', 'detection', 'incidents', 'location', 'map', 'stations', 'proximity',
  'vehicles', 'callers', 'tollfree', 'history', 'notifications', 'chat', 'dispatch', 'staff', 'contacts', 'safety',
]);

class PanelErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <div role="alert" className="m-4 rounded-lg border border-border bg-card p-4 space-y-3">
          <h2 className="font-semibold">This panel could not be loaded</h2>
          <p className="text-sm text-muted-foreground">Choose another panel or reload the page to try again.</p>
          <button className="rounded-md border border-border px-3 py-2 text-sm" onClick={() => window.location.reload()}>
            Reload page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const Index = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedView = searchParams.get('view') ?? 'overview';
  const activeTab = dashboardViews.has(requestedView) ? requestedView : 'overview';
  const selectedIncident = searchParams.get('incident') ?? '';
  const [city, setCity] = useState<CityKey>(getCurrentCity());
  const [refreshKey, setRefreshKey] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const requested = searchParams.get('city');
    const nextCity = indianCities.find(item => item.key === requested)?.key ?? 'hyderabad';
    if (getCurrentCity() !== nextCity) {
      setCurrentCity(nextCity);
      setCity(nextCity);
      setRefreshKey(key => key + 1);
    }
  }, [searchParams]);

  const navigate = useCallback((tab: string) => {
    if (!dashboardViews.has(tab)) return;
    setSearchParams(previous => {
      const next = new URLSearchParams(previous);
      if (tab === 'overview') next.delete('view');
      else next.set('view', tab);
      return next;
    });
    setMenuOpen(false);
  }, [setSearchParams]);

  const selectIncident = useCallback((id: string) => {
    setSearchParams(previous => {
      const next = new URLSearchParams(previous);
      if (id) next.set('incident', id); else next.delete('incident');
      return next;
    }, { replace: true });
  }, [setSearchParams]);

  const openIncident = useCallback((id: string) => {
    setSearchParams(previous => {
      const next = new URLSearchParams(previous);
      next.set('view', 'incidents');
      next.set('incident', id);
      return next;
    });
    setMenuOpen(false);
  }, [setSearchParams]);

  const handleCityChange = useCallback((newCity: CityKey) => {
    setSearchParams(previous => {
      const next = new URLSearchParams(previous);
      next.set('city', newCity);
      next.delete('incident');
      return next;
    });
  }, [setSearchParams]);

  const citySelector = (
    <div className="space-y-2">
      <CitySelector currentCity={city} onCityChange={handleCityChange} />
      <LanguageSelector compact />
    </div>
  );

  const renderContent = () => {
    switch (activeTab) {
      case 'overview':
        return <CommandOverview key={refreshKey} onOpenIncident={openIncident} onNavigate={navigate} onCityChange={handleCityChange} />;
      case 'sos':
        return <SosAlertsPanel />;
      case 'detection':
        return <FireDetectionPanel demoMode />;
      case 'incidents':
        return <IncidentPanel key={refreshKey} selectedId={selectedIncident} onSelect={selectIncident} onOpenMap={() => navigate('map')} />;
      case 'location':
        return <LocationPanel key={refreshKey} incidentId={selectedIncident} />;
      case 'map':
        return (
          <div className="flex flex-col h-full">
            <div className="p-4 border-b border-border">
              <h2 className="text-sm font-bold tracking-tight">LIVE TACTICAL MAP</h2>
              <p className="text-xs text-muted-foreground mt-0.5 font-mono">Real-time incident & vehicle positions</p>
            </div>
            <div className="flex-1 p-4">
              <MapWorkspace key={refreshKey} selectedIncidentId={selectedIncident} onCityChange={handleCityChange} onSelectIncident={openIncident} />
            </div>
          </div>
        );
      case 'stations':
        return <NearestStationsPanel key={refreshKey} incidentId={selectedIncident} />;
      case 'proximity':
        return <EmergencyResponsePanel key={refreshKey} incidentId={selectedIncident} />;
      case 'vehicles':
        return <VehicleTracker key={refreshKey} />;
      case 'callers':
        return <CallerTrackingPanel key={refreshKey} />;
      case 'tollfree':
        return <TollFreeCenter key={refreshKey} />;
      case 'history':
        return <IncidentHistoryPanel key={refreshKey} onOpenIncident={openIncident} />;
      case 'notifications':
        return <NotificationCenter key={refreshKey} onSelectIncident={openIncident} />;
      case 'chat':
        return <EmergencyChat />;
      case 'dispatch':
        return <DispatcherConsole />;
      case 'staff':
        return <StaffAccessPanel />;
      case 'contacts':
        return <EmergencyContactsPanel />;
      case 'safety':
        return <SafetyGuide />;
      default:
        return <CommandOverview key={refreshKey} onOpenIncident={openIncident} onNavigate={navigate} onCityChange={handleCityChange} />;
    }
  };

  return (
    <div className="flex h-[100dvh] overflow-hidden bg-background scanline">
      <div className="hidden min-h-0 md:flex">
        <DashboardSidebar activeTab={activeTab} onTabChange={navigate} citySelector={citySelector} />
      </div>
      <main className="flex-1 min-w-0 overflow-hidden flex flex-col">
        <div className="flex items-center justify-between md:justify-end gap-2 px-4 py-1.5 border-b border-border">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <button className="md:hidden inline-flex items-center gap-2 rounded-md px-2 py-2 text-sm" aria-label="Open dashboard navigation">
                <Menu className="h-5 w-5" /> Menu
              </button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 max-w-[90vw] p-0">
              <SheetTitle className="sr-only">Dashboard navigation</SheetTitle>
              <SheetDescription className="sr-only">Choose a dashboard panel or city.</SheetDescription>
              <DashboardSidebar activeTab={activeTab} onTabChange={navigate} citySelector={citySelector} mobile />
            </SheetContent>
          </Sheet>
          <div className="flex items-center gap-2">
            <DashboardSearch activeTab={activeTab} onNavigate={navigate} />
            <LanguageSelector />
          </div>
        </div>
        <ConnectionStatusBanner />
        <FirmsStatusBar />
        <div className="flex-1 min-h-0 overflow-y-auto md:overflow-hidden">
          <PanelErrorBoundary key={activeTab}>
            <Suspense fallback={<div role="status" className="p-4 text-sm text-muted-foreground">Loading panel…</div>}>
              {renderContent()}
            </Suspense>
          </PanelErrorBoundary>
        </div>
      </main>
    </div>
  );
};

export default Index;
