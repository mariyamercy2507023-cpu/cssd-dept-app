import './globals.css';
import { AuthProvider } from '@/context/AuthContext';
import { LanguageProvider } from '@/context/LanguageContext';

export const metadata = {
  title: 'CSSD SteriTrack Pro | Hospital Central Sterile Supply Department Portal',
  description: 'Advanced Sterile Processing & Barcode/QR Instrument Tracking across Zones I, II, and III.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="antialiased">
        <LanguageProvider>
          <AuthProvider>{children}</AuthProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
