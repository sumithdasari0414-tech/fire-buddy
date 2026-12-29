import { motion } from 'framer-motion';
import { emergencyPrecautions } from '@/data/mockData';
import { DoorOpen, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useI18n } from '@/i18n/I18nProvider';
import { LANGUAGES } from '@/i18n/translations';

export function SafetyGuide() {
  const { lang, t } = useI18n();
  return (
    <div className="flex flex-col h-full overflow-y-auto">
      <div className="p-4 border-b border-border">
        <h2 className="text-sm font-bold tracking-tight">{t('nav.safety')}</h2>
        <Link to={'/public?lang=' + lang} className="mt-2 inline-block text-sm text-primary underline">
          {t('nav.safety')} · {LANGUAGES.find(item => item.code === lang)?.native}
        </Link>
        <p lang="en" className="text-xs text-muted-foreground mt-1">General guidance. Follow local emergency instructions. Additional notes below are in English.</p>
      </div>

      <div lang="en" dir="ltr" className="p-4 space-y-6">
        {/* Emergency Exits */}
        <section>
          <div className="flex items-center gap-2 mb-3">
            <DoorOpen className="w-4 h-4 text-success" />
            <h3 className="text-sm font-bold">EVACUATION</h3>
          </div>
          <div className="bg-secondary rounded-lg p-3 border border-border space-y-2 text-sm text-muted-foreground">
            <p>Follow your building's posted evacuation routes and instructions from local responders. Leave by a safe exit and go to the designated meeting point.</p>
            <p>If you cannot leave safely, move away from smoke, call local emergency services and tell them your location.</p>
          </div>
        </section>

        {/* Precautions */}
        <section>
          <div className="flex items-center gap-2 mb-3">
            <ShieldCheck className="w-4 h-4 text-warning" />
            <h3 className="text-sm font-bold">PRECAUTIONS & FIRST AID</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {emergencyPrecautions.filter(item => ['Stop, Drop & Roll', 'Stay Low', 'Do Not Use Elevators', 'Close Doors Behind You'].includes(item.title)).map((item, i) => (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06 }}
                className="bg-secondary rounded-lg p-3 border border-border"
              >
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="text-lg">{item.icon}</span>
                  <p className="text-sm font-bold">{item.title}</p>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">{item.description}</p>
              </motion.div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
