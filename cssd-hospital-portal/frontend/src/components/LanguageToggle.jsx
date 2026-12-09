'use client';
import { Globe } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';

const LANGS = [
  { code: 'en', label: 'EN' },
  { code: 'ta', label: 'தமிழ்' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'es', label: 'ES' },
];

export default function LanguageToggle({ dark = false }) {
  const { lang, setLang } = useLanguage();
  return (
    <div className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium border ${
      dark ? 'border-white/20 bg-white/10 text-white' : 'border-slate-200 bg-white text-slate-700'
    }`}>
      <Globe className="w-3.5 h-3.5 opacity-80" />
      {LANGS.map((item) => (
        <button
          key={item.code}
          type="button"
          onClick={() => setLang(item.code)}
          className={`px-1.5 py-0.5 rounded transition ${
            lang === item.code
              ? 'bg-skybrand-500 text-white font-semibold'
              : dark ? 'hover:bg-white/15 text-slate-200' : 'hover:bg-slate-100 text-slate-600'
          }`}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
