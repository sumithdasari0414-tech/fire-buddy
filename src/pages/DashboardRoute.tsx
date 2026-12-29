import { I18nProvider } from '@/i18n/I18nProvider';
import Index from './Index';

export default function DashboardRoute() {
  return <I18nProvider><Index /></I18nProvider>;
}

