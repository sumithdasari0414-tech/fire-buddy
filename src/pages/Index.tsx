import { lazy, Suspense, useState, useCallback } from 'react';
import { DashboardSidebar } from '@/components/dashboard/DashboardSidebar';
import { CitySelector } from '@/components/dashboard/CitySelector';
const AuthorizedIncidentFeedPanel = lazy(() => import('@/components/dashboard/AuthorizedIncidentFeedPanel').then(m => ({ default: m.AuthorizedIncidentFeedPanel })));
const CommandOverview = lazy(() => import('@/components/dashboard/CommandOverview').then(m => ({ default: m.CommandOverview })));
const DuplicateReviewPanel = lazy(() => import('@/components/dashboard/DuplicateReviewPanel').then(m => ({ default: m.DuplicateReviewPanel })));
const BuildingRiskPanel = lazy(() => import('@/components/dashboard/BuildingRiskPanel').then(m => ({ default: m.BuildingRiskPanel })));
const IncidentPanel = lazy(() => import('@/components/dashboard/IncidentPanel').then(m => ({ default: m.IncidentPanel })));
const IncidentMap = lazy(() => import('@/components/dashboard/IncidentMap').then(m => ({ default: m.IncidentMap })));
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
import { LanguageSelector } from '@/components/LanguageSelector';
import { ConnectionStatusBanner } from '@/components/dashboard/ConnectionStatusBanner';
import { DemoModeBanner } from '@/components/dashboard/DemoModeBanner';
import { SystemHealthPanel } from '@/components/dashboard/SystemHealthPanel';
import { setCurrentCity, getCurrentCity, CityKey } from '@/data/mockData';

const Index = () => {
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedIncident, setSelectedIncident] = useState<string>('INC-001');
  const [city, setCity] = useState<CityKey>(getCurrentCity());
  const [refreshKey, setRefreshKey] = useState(0);

  const handleCityChange = useCallback((newCity: CityKey) => {
    setCurrentCity(newCity);
    setCity(newCity);
    setSelectedIncident('INC-001');
    setRefreshKey(k => k + 1);
  }, []);

  const renderContent = () => {
    switch (activeTab) {
      case 'trusted-feed': return <AuthorizedIncidentFeedPanel />;
      case 'overview': return <CommandOverview key={refreshKey} onSelectIncident={setSelectedIncident} onNavigate={setActiveTab} />;
      case 'building-risk': return <BuildingRiskPanel />;
      case 'duplicate-review': return <DuplicateReviewPanel />;
      case 'sos': return <SosAlertsPanel />;
      case 'detection': return <FireDetectionPanel demoMode />;
      case 'incidents': return <IncidentPanel key={refreshKey} selectedId={selectedIncident} onSelect={setSelectedIncident} />;
      case 'location': return <LocationPanel key={refreshKey} incidentId={selectedIncident} />;
      case 'map':
        return <div className="flex flex-col h-full">
          <div className="p-4 border-b border-border"><h2 className="text-sm font-bold tracking-tight">MAP PREVIEW</h2><p className="text-xs text-muted-foreground mt-0.5 font-mono">Illustrative positions only — not a live operational map</p></div>
          <div className="flex-1 p-4"><IncidentMap key={refreshKey} onSelectIncident={(id) => { setSelectedIncident(id); setActiveTab('incidents'); }} /></div>
        </div>;
      case 'stations': return <NearestStationsPanel key={refreshKey} incidentId={selectedIncident} />;
      case 'proximity': return <EmergencyResponsePanel key={refreshKey} incidentId={selectedIncident} />;
      case 'vehicles': return <VehicleTracker key={refreshKey} />;
      case 'callers': return <CallerTrackingPanel key={refreshKey} />;
      case 'tollfree': return <TollFreeCenter key={refreshKey} />;
      case 'history': return <IncidentHistoryPanel key={refreshKey} />;
      case 'notifications': return <NotificationCenter key={refreshKey} />;
      case 'chat': return <EmergencyChat />;
      case 'dispatch': return <DispatcherConsole />;
      case 'staff': return <StaffAccessPanel />;
      case 'contacts': return <EmergencyContactsPanel />;
      case 'safety': return <SafetyGuide />;
      default: return <CommandOverview key={refreshKey} onSelectIncident={setSelectedIncident} onNavigate={setActiveTab} />;
    }
  };

  return (
    <div className="flex h-screen overflow-hidden bg-background scanline">
      <DashboardSidebar activeTab={activeTab} onTabChange={setActiveTab}
        citySelector={<div className="space-y-2"><CitySelector currentCity={city} onCityChange={handleCityChange} /><LanguageSelector compact /></div>} />
      <main className="flex-1 overflow-hidden flex flex-col">
        <DemoModeBanner />
        <div className="flex justify-end px-4 py-1.5 border-b border-border"><LanguageSelector /></div>
        <ConnectionStatusBanner />
        <SystemHealthPanel />
        <div className="flex-1 overflow-hidden">
          <Suspense fallback={<div className="flex h-full items-center justify-center text-xs text-muted-foreground" role="status">Loading demo panel…</div>}>
            {renderContent()}
          </Suspense>
        </div>
      </main>
    </div>
  );
};

export default Index;
