import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Flame, PhoneCall, DoorOpen, MapPin, Users, LayoutDashboard, Share2, Printer } from 'lucide-react';
import { additionalGuideCopy } from '@/lib/publicGuideTranslations';
import { CityReferenceMap } from '@/components/CityReferenceMap';

const copy = {
  en: {
    title: 'Emergency help in India', call: 'Call 112',
    intro: 'If there is immediate danger, call the national emergency number from a safe place.',
    notice: 'FireBuddy does not contact emergency services or guarantee a response.',
    steps: 'If you can leave safely',
    items: ['Use a safe exit and follow the posted evacuation route. Avoid lifts during a fire.', 'Tell the emergency operator your location and what is happening.', 'Go to a safe meeting point. Do not go back into a burning building.'],
    trapped: 'If you cannot escape, close the door, call 112 and tell the operator where you are.',
    dashboard: 'Staff dashboard', language: 'Language', source: 'Official information about 112',
    share: 'Share guide', print: 'Print guide', copied: 'Guide link copied.', shareError: 'Could not share the link. Copy the page address instead.',
    map: 'City street map', city: 'City', show: 'Show map', external: 'Open in OpenStreetMap',
    mapNote: 'General street reference only. This map does not show live incidents or dispatch.', skip: 'Skip to guide',
  },
  hi: {
    title: 'भारत में आपातकालीन सहायता', call: '112 पर कॉल करें',
    intro: 'तत्काल खतरा होने पर सुरक्षित जगह से राष्ट्रीय आपातकालीन नंबर पर कॉल करें।',
    notice: 'FireBuddy आपातकालीन सेवाओं से संपर्क नहीं करता और सहायता की गारंटी नहीं देता।',
    steps: 'यदि सुरक्षित रूप से बाहर निकल सकें',
    items: ['सुरक्षित निकास और निर्धारित रास्ते का उपयोग करें। आग के दौरान लिफ्ट का उपयोग न करें।', 'आपातकालीन ऑपरेटर को अपना स्थान और स्थिति बताएं।', 'सुरक्षित सभा स्थल पर जाएं। जलती इमारत में वापस न जाएं।'],
    trapped: 'यदि बाहर नहीं निकल सकते, तो दरवाजा बंद करें, 112 पर कॉल करें और अपना स्थान बताएं।',
    dashboard: 'स्टाफ डैशबोर्ड', language: 'भाषा', source: '112 की आधिकारिक जानकारी',
    share: 'मार्गदर्शिका साझा करें', print: 'प्रिंट करें', copied: 'लिंक कॉपी हो गया।', shareError: 'लिंक साझा नहीं हुआ। पेज का पता कॉपी करें।',
    map: 'शहर का सड़क नक्शा', city: 'शहर', show: 'नक्शा दिखाएं', external: 'OpenStreetMap में खोलें',
    mapNote: 'यह सामान्य सड़क नक्शा है। इसमें लाइव घटनाएं या आपातकालीन प्रेषण नहीं दिखते।', skip: 'मार्गदर्शिका पर जाएं',
  },
  te: {
    title: 'భారతదేశంలో అత్యవసర సహాయం', call: '112 కు కాల్ చేయండి',
    intro: 'తక్షణ ప్రమాదం ఉంటే సురక్షితమైన ప్రదేశం నుంచి జాతీయ అత్యవసర నంబరుకు కాల్ చేయండి.',
    notice: 'FireBuddy అత్యవసర సేవలను సంప్రదించదు, సహాయం అందుతుందని హామీ ఇవ్వదు.',
    steps: 'సురక్షితంగా బయటకు వెళ్లగలిగితే',
    items: ['సురక్షితమైన నిష్క్రమణ మార్గాన్ని ఉపయోగించండి. అగ్ని ప్రమాదంలో లిఫ్టులను ఉపయోగించవద్దు.', 'మీ స్థానం మరియు పరిస్థితిని అత్యవసర ఆపరేటర్‌కు చెప్పండి.', 'సురక్షితమైన సమావేశ స్థలానికి వెళ్లండి. మంటలు ఉన్న భవనంలోకి తిరిగి వెళ్లవద్దు.'],
    trapped: 'బయటకు వెళ్లలేకపోతే తలుపు మూసి 112 కు కాల్ చేసి మీ స్థానం చెప్పండి.',
    dashboard: 'సిబ్బంది డాష్‌బోర్డ్', language: 'భాష', source: '112 గురించి అధికారిక సమాచారం',
    share: 'గైడ్ పంచుకోండి', print: 'ప్రింట్ చేయండి', copied: 'లింక్ కాపీ అయింది.', shareError: 'లింక్ పంచుకోలేకపోయాం. పేజీ చిరునామా కాపీ చేయండి.',
    map: 'నగర వీధుల మ్యాప్', city: 'నగరం', show: 'మ్యాప్ చూపించండి', external: 'OpenStreetMapలో తెరవండి',
    mapNote: 'ఇది సాధారణ వీధుల మ్యాప్. ప్రత్యక్ష ఘటనలు లేదా అత్యవసర పంపిణీ ఇందులో కనిపించవు.', skip: 'గైడ్‌కు వెళ్లండి',
  },
};

const guideCopy = { ...copy, ...additionalGuideCopy };
type GuideLanguage = keyof typeof guideCopy;
const languages: { code: GuideLanguage; name: string }[] = [
  { code: 'en', name: 'English' }, { code: 'hi', name: 'हिन्दी' }, { code: 'te', name: 'తెలుగు' },
  { code: 'ta', name: 'தமிழ்' }, { code: 'kn', name: 'ಕನ್ನಡ' }, { code: 'ml', name: 'മലയാളം' },
  { code: 'bn', name: 'বাংলা' }, { code: 'mr', name: 'मराठी' }, { code: 'gu', name: 'ગુજરાતી' },
  { code: 'pa', name: 'ਪੰਜਾਬੀ' }, { code: 'ur', name: 'اردو' },
  { code: 'as', name: 'অসমীয়া' }, { code: 'or', name: 'ଓଡ଼ିଆ' },
];
const citySearchLabels: Record<GuideLanguage, string> = {
  en: 'Search cities', hi: 'शहर खोजें', te: 'నగరాలను వెతకండి', ta: 'நகரங்களைத் தேடுங்கள்',
  kn: 'ನಗರಗಳನ್ನು ಹುಡುಕಿ', ml: 'നഗരങ്ങൾ തിരയുക', bn: 'শহর খুঁজুন', mr: 'शहरे शोधा',
  gu: 'શહેરો શોધો', pa: 'ਸ਼ਹਿਰ ਲੱਭੋ', ur: 'شہر تلاش کریں',
  as: 'চহৰ বিচাৰক', or: 'ସହର ଖୋଜନ୍ତୁ',
};

export default function PublicSafety() {
  const [params, setParams] = useSearchParams();
  const requestedLanguage = params.get('lang');
  const language = languages.find(item => item.code === requestedLanguage)?.code ?? 'en';
  const [message, setMessage] = useState('');
  const text = guideCopy[language];
  const icons = [DoorOpen, MapPin, Users];
  const shareGuide = async () => {
    const url = new URL('/public', window.location.origin);
    url.searchParams.set('lang', language);
    const city = params.get('city');
    if (city) url.searchParams.set('city', city);
    setMessage('');
    try {
      if (navigator.share) await navigator.share({ title: 'FireBuddy', url: url.toString() });
      else { await navigator.clipboard.writeText(url.toString()); setMessage(text.copied); }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) setMessage(text.shareError);
    }
  };
  return (
    <main className="min-h-screen bg-background text-foreground" lang={language} dir={language === 'ur' ? 'rtl' : 'ltr'}>
      <a href="#guide" className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:bg-background focus:p-3">
        {text.skip}
      </a>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-8">
        <div className="flex items-center gap-2 font-bold text-lg"><Flame className="h-6 w-6 text-primary" /> FireBuddy</div>
        <label className="flex items-center gap-2 text-sm">
          {text.language}
          <select value={language} onChange={e => {
            const next = new URLSearchParams(params);
            next.set('lang', e.target.value);
            setParams(next, { replace: true });
            setMessage('');
          }} className="rounded-md border border-border bg-secondary px-2 py-2">
            {languages.map(item => <option key={item.code} value={item.code} lang={item.code}>{item.name}</option>)}
          </select>
        </label>
      </header>
      <div id="guide" tabIndex={-1} className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-8 sm:py-12">
        <section className="space-y-4 rounded-xl border border-primary/40 bg-card p-5 sm:p-8">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{text.title}</h1>
          <p className="text-base text-muted-foreground">{text.intro}</p>
          <a href="tel:112" className="inline-flex min-h-12 items-center gap-3 rounded-lg bg-primary px-5 py-3 text-lg font-bold text-primary-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
            <PhoneCall className="h-5 w-5" /> {text.call}
          </a>
          <p className="text-sm font-medium text-warning">{text.notice}</p>
          <a href="#city-map" className="inline-flex text-sm text-primary underline">{text.map} ↓</a>
        </section>
        <section className="space-y-3">
          <h2 className="text-xl font-bold">{text.steps}</h2>
          <ol className="space-y-3">
            {text.items.map((item, index) => { const Icon = icons[index]; return (
              <li key={index} className="flex gap-3 rounded-lg border border-border bg-card p-4 text-sm sm:text-base">
                <Icon className="mt-0.5 h-5 w-5 flex-shrink-0 text-primary" /><span>{index + 1}. {item}</span>
              </li>
            ); })}
          </ol>
          <p className="rounded-lg border border-border bg-secondary p-4 text-sm">{text.trapped}</p>
        </section>
        <CityReferenceMap labels={{ ...text, searchCity: citySearchLabels[language] }} />
        <div className="flex flex-wrap gap-3 print:hidden">
          <button onClick={shareGuide} className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm"><Share2 className="h-4 w-4" /> {text.share}</button>
          <button onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm"><Printer className="h-4 w-4" /> {text.print}</button>
        </div>
        <p role="status" className="text-sm text-muted-foreground">{message}</p>
        <footer className="flex flex-wrap items-center justify-between gap-4 text-sm text-muted-foreground print:hidden">
          <a className="underline" href="https://www.mha.gov.in/emergency-response-support-system-erss" target="_blank" rel="noreferrer">{text.source}</a>
          <Link to="/dashboard" className="inline-flex items-center gap-2 underline"><LayoutDashboard className="h-4 w-4" /> {text.dashboard}</Link>
        </footer>
      </div>
    </main>
  );
}
