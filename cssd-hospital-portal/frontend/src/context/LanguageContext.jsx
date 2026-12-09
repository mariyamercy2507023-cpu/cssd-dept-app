'use client';
import { createContext, useContext, useState, useEffect } from 'react';

const TRANSLATIONS = {
  en: {
    brand: 'CSSD SteriTrack Pro',
    heroTitle: 'Advanced Sterile Processing & Instrument Tracking',
    heroSub: 'Ensuring 100% traceability, compliance, and efficiency across all sterilization zones.',
    ctaPortal: 'Enter CSSD Portal',
    ctaZones: 'Explore 3 Sterile Zones',
    statTracked: 'Instruments Tracked',
    statCycles: 'Sterilization Cycles',
    statAudits: 'Audits Passed',
    navOverview: 'Dashboard Overview',
    navScanning: '1. Scanning & Spreadsheet',
    navZone1: '2. Zone I: Intake & Decon',
    navZone2: '3. Zone II: Packing & Batches',
    navZone3: '4. Zone III: Drawers & Delivery',
    navInventory: '5. Inventory & Surgical Sets',
    navAdmin: '6. Admin Panel & Staff',
    login: 'Portal Login',
    logout: 'Sign Out',
    searchPlaceholder: 'Fuzzy search barcode, instrument, batch, OT, staff (typo-tolerant)...',
  },
  ta: {
    brand: 'CSSD ஸ்டெரிட்ராக் ப்ரோ',
    heroTitle: 'மேம்பட்ட கிருமி நீக்கம் மற்றும் கருவி கண்காணிப்பு',
    heroSub: 'அனைத்து கிருமி நீக்க மண்டலங்களிலும் 100% கண்காணிப்பு, தரம் மற்றும் செயல்திறனை உறுதி செய்கிறது.',
    ctaPortal: 'போர்ட்டலில் நுழையவும்',
    ctaZones: '3 மண்டலங்களைக் காண்க',
    statTracked: 'கண்காணிக்கப்படும் கருவிகள்',
    statCycles: 'கிருமி நீக்க சுழற்சிகள்',
    statAudits: 'தணிக்கைகள் வெற்றி',
    navOverview: 'டாஷ்போர்டு சுருக்கம்',
    navScanning: '1. ஸ்கேனிங் & விரிதாள்',
    navZone1: '2. மண்டலம் I: வரவு & சுத்திகரிப்பு',
    navZone2: '3. மண்டலம் II: பேக்கிங் & தொகுதிகள்',
    navZone3: '4. மண்டலம் III: டிராயர்கள் & விநியோகம்',
    navInventory: '5. இருப்பு & அறுவை சிகிச்சை தொகுப்புகள்',
    navAdmin: '6. நிர்வாகம் & ஊழியர்கள்',
    login: 'உள்நுழைவு',
    logout: 'வெளியேறு',
    searchPlaceholder: 'பார்கோடு, கருவி, தொகுதி, அறுவை சிகிச்சை அறையைத் தேடுங்கள்...',
  },
  hi: {
    brand: 'CSSD स्टेरीट्रैक प्रो',
    heroTitle: 'उन्नत स्टेरिल प्रोसेसिंग और इंस्ट्रूमेंट ट्रैकिंग',
    heroSub: 'सभी स्टेरिलाइजेशन ज़ोन में 100% ट्रेसेबिलिटी, अनुपालन और दक्षता सुनिश्चित करना।',
    ctaPortal: 'CSSD पोर्टल खोलें',
    ctaZones: 'तीनों ज़ोन देखें',
    statTracked: 'ट्रैक किए गए उपकरण',
    statCycles: 'स्टेरिलाइजेशन चक्र',
    statAudits: 'ऑडिट सफल',
    navOverview: 'डैशबोर्ड अवलोकन',
    navScanning: '1. स्कैनिंग और स्प्रेडशीट',
    navZone1: '2. ज़ोन I: इनटेक और डीकॉन',
    navZone2: '3. ज़ोन II: पैकिंग और बैच',
    navZone3: '4. ज़ोन III: ड्रॉअर और डिलीवरी',
    navInventory: '5. इन्वेंटरी और सर्जिकल सेट',
    navAdmin: '6. एडमिन पैनल और स्टाफ',
    login: 'लॉगिन',
    logout: 'लॉग आउट',
    searchPlaceholder: 'बारकोड, उपकरण, बैच, ओटी या स्टाफ खोजें...',
  },
  es: {
    brand: 'CSSD SteriTrack Pro',
    heroTitle: 'Procesamiento Estéril Avanzado y Seguimiento de Instrumentos',
    heroSub: 'Garantizando 100% de trazabilidad, cumplimiento y eficiencia en todas las zonas de esterilización.',
    ctaPortal: 'Entrar al Portal CSSD',
    ctaZones: 'Explorar 3 Zonas Estériles',
    statTracked: 'Instrumentos Rastreados',
    statCycles: 'Ciclos de Esterilización',
    statAudits: 'Auditorías Aprobadas',
    navOverview: 'Resumen del Panel',
    navScanning: '1. Escaneo y Hoja de Datos',
    navZone1: '2. Zona I: Recepción y Descont.',
    navZone2: '3. Zona II: Empaque y Lotes',
    navZone3: '4. Zona III: Cajones y Entrega',
    navInventory: '5. Inventario y Sets Quirúrgicos',
    navAdmin: '6. Panel Admin y Personal',
    login: 'Iniciar Sesión',
    logout: 'Salir',
    searchPlaceholder: 'Búsqueda difusa de código, instrumento, lote, quirófano...',
  },
};

const LanguageContext = createContext({ lang: 'en', setLang: () => {}, t: (k) => k });

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState('en');

  useEffect(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem('cssd_lang') : null;
    if (saved && TRANSLATIONS[saved]) setLangState(saved);
  }, []);

  const setLang = (next) => {
    if (TRANSLATIONS[next]) {
      setLangState(next);
      if (typeof window !== 'undefined') localStorage.setItem('cssd_lang', next);
    }
  };

  const t = (key) => TRANSLATIONS[lang]?.[key] || TRANSLATIONS.en[key] || key;

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
