import { useCallback, useEffect, useMemo, useState } from 'react';
import { useIncidents } from './useIncidents';

const STORAGE_KEY = 'firebuddy_read_incident_updates';
const CHANGE_EVENT = 'firebuddy-incident-updates-read';

function readIds(): string[] {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function useIncidentNotifications() {
  const { incidents, status, error, reload } = useIncidents();
  const [read, setRead] = useState<string[]>(readIds);

  useEffect(() => {
    const refresh = () => setRead(readIds());
    window.addEventListener(CHANGE_EVENT, refresh);
    return () => window.removeEventListener(CHANGE_EVENT, refresh);
  }, []);

  const notifications = useMemo(() => incidents.map(incident => {
    const key = JSON.stringify([incident.id, incident.status, incident.severity]);
    return { key, incident, read: read.includes(key) };
  }).sort((a, b) => b.incident.timestamp.localeCompare(a.incident.timestamp)), [incidents, read]);

  const markRead = useCallback((keys: string[]) => {
    const next = [...new Set([...readIds(), ...keys])].slice(-500);
    setRead(next);
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event(CHANGE_EVENT));
    } catch {
      // Reading remains available in this view if browser storage is disabled.
    }
  }, []);

  return { notifications, unread: notifications.filter(item => !item.read).length, markRead, status, error, reload };
}

