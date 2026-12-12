// Google Maps base-map preview only. This component deliberately does not
// subscribe to incident, station, or vehicle feeds and does not request routes.
import { useEffect, useRef, useState } from 'react';
import { loadGoogleMaps } from '@/lib/googleMaps';
import { getCityConfig } from '@/data/mockData';
import { Loader2, AlertTriangle } from 'lucide-react';

const darkStyle: google.maps.MapTypeStyle[] = [
  { elementType: 'geometry', stylers: [{ color: '#17171d' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#85858f' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#17171d' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#22222a' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#33333d' }] },
  { featureType: 'road', elementType: 'labels.text.fill', stylers: [{ color: '#6e6e78' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0a1520' }] },
  { featureType: 'administrative', elementType: 'geometry.stroke', stylers: [{ color: '#3a3a44' }] },
];

export function LiveGoogleMap() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const [ready, setReady] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const city = getCityConfig();

  useEffect(() => {
    let cancelled = false;
    loadGoogleMaps()
      .then((maps) => {
        if (cancelled || !containerRef.current) return;
        mapRef.current = new maps.Map(containerRef.current, {
          center: { lat: city.center.lat, lng: city.center.lng },
          zoom: 11,
          styles: darkStyle,
          disableDefaultUI: true,
          zoomControl: true,
          gestureHandling: 'greedy',
          clickableIcons: false,
        });
        setReady(true);
      })
      .catch((err: unknown) => {
        if (!cancelled) setMapError(err instanceof Error ? err.message : 'Map unavailable');
      });
    return () => {
      cancelled = true;
      mapRef.current = null;
    };
    // Map is initialized once; city changes are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (ready && mapRef.current) {
      mapRef.current.setCenter({ lat: city.center.lat, lng: city.center.lng });
    }
  }, [ready, city.center.lat, city.center.lng]);

  return (
    <div className="relative w-full h-full min-h-[400px] rounded-lg overflow-hidden bg-secondary">
      <div ref={containerRef} className="absolute inset-0" />
      {!ready && !mapError && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 bg-background/70">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
          <p className="text-xs font-mono text-muted-foreground">Loading base map preview…</p>
        </div>
      )}
      {mapError && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 bg-background/80 p-4 text-center">
          <AlertTriangle className="w-6 h-6 text-critical" />
          <p className="text-xs font-mono text-muted-foreground">Base map unavailable</p>
        </div>
      )}
      <div className="absolute top-3 left-3 z-20 bg-card/90 backdrop-blur border border-border rounded-lg px-3 py-2">
        <p className="text-[10px] font-mono text-success">{city.name.toUpperCase()} MAP PREVIEW</p>
        <p className="text-[9px] font-mono text-muted-foreground">Base map only — no incident, station, vehicle, or route data is connected.</p>
      </div>
    </div>
  );
}
