'use client';
import { useState, useRef, useEffect } from 'react';
import { Barcode, Camera, Keyboard, Search, X, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '@/lib/api';

export default function TypeOrScanInput({
  onSelectCode,
  placeholder = 'Scan Barcode/QR or type instrument name / code...',
  buttonLabel = 'Submit',
  disabled = false,
}) {
  const [mode, setMode] = useState('SCAN');
  const [value, setValue] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const timerRef = useRef(null);

  useEffect(() => {
    if (mode !== 'TYPE' || value.trim().length < 2) { setSuggestions([]); return; }
    const handle = setTimeout(async () => {
      try {
        const res = await apiFetch(`/instruments?q=${encodeURIComponent(value.trim())}`);
        setSuggestions((res.instruments || []).slice(0, 6));
      } catch { setSuggestions([]); }
    }, 220);
    return () => clearTimeout(handle);
  }, [value, mode]);

  const stopCamera = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (streamRef.current) { streamRef.current.getTracks().forEach((t) => t.stop()); streamRef.current = null; }
    setCameraActive(false);
  };

  useEffect(() => () => stopCamera(), []);

  const startCameraScanner = async () => {
    setCameraError('');
    if (typeof window === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera API unavailable in this browser. Use USB Barcode Scanner or Type Mode.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) { videoRef.current.srcObject = stream; videoRef.current.play(); }
      }, 100);

      if ('BarcodeDetector' in window) {
        const detector = new window.BarcodeDetector({ formats: ['qr_code', 'code_128', 'code_39', 'ean_13'] });
        timerRef.current = setInterval(async () => {
          if (!videoRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes.length > 0 && codes[0].rawValue) {
              const scanned = codes[0].rawValue;
              setValue(scanned);
              stopCamera();
              onSelectCode(scanned, 'SCAN');
              setValue('');
            }
          } catch {}
        }, 450);
      } else {
        setCameraError('Live camera started, but browser BarcodeDetector is unsupported. Use USB scanner or Type Mode.');
      }
    } catch {
      setCameraError('Unable to access camera. Please allow camera permission or use Type/USB Scan mode.');
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!value.trim() || disabled) return;
    onSelectCode(value.trim(), mode);
    setValue('');
    setSuggestions([]);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg bg-slate-100 p-1 text-xs font-semibold">
          <button type="button" onClick={() => setMode('SCAN')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition ${mode === 'SCAN' ? 'bg-navy-900 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>
            <Barcode className="w-3.5 h-3.5" /> Barcode / QR Scan
          </button>
          <button type="button" onClick={() => setMode('TYPE')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition ${mode === 'TYPE' ? 'bg-skybrand-500 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>
            <Keyboard className="w-3.5 h-3.5" /> Manual Type
          </button>
        </div>
        <button type="button" onClick={cameraActive ? stopCamera : startCameraScanner} disabled={disabled}
          className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 disabled:opacity-50">
          <Camera className="w-3.5 h-3.5 text-skybrand-600" />
          {cameraActive ? 'Stop Camera' : 'Camera QR/Barcode'}
        </button>
      </div>

      <form onSubmit={handleSubmit} className="relative flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            disabled={disabled}
            placeholder={mode === 'SCAN' ? 'Focus here & scan Barcode/QR (e.g. BC-CSSD-10001)...' : placeholder}
            className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-skybrand-500 disabled:bg-slate-100"
          />
          {suggestions.length > 0 && mode === 'TYPE' && (
            <div className="absolute z-30 mt-1 w-full bg-white rounded-xl border border-slate-200 shadow-lg max-h-56 overflow-y-auto">
              {suggestions.map((inst) => (
                <button key={inst.id} type="button"
                  onClick={() => { onSelectCode(inst.barcode, 'TYPE', inst); setValue(''); setSuggestions([]); }}
                  className="w-full text-left px-3 py-2 hover:bg-sky-50 flex items-center justify-between text-xs border-b last:border-0 border-slate-100">
                  <div>
                    <div className="font-semibold text-slate-900">{inst.name}</div>
                    <div className="text-slate-500">{inst.barcode} • Type: <span className="font-medium text-skybrand-600">{inst.instrument_type}</span> • {inst.current_zone}</div>
                  </div>
                  <CheckCircle2 className="w-4 h-4 text-skybrand-500 shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>
        <button type="submit" disabled={disabled || !value.trim()}
          className="px-4 py-2.5 rounded-lg bg-skybrand-500 hover:bg-skybrand-600 text-white text-sm font-semibold transition disabled:opacity-50">
          {buttonLabel}
        </button>
      </form>

      {cameraError && <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">{cameraError}</p>}

      {cameraActive && (
        <div className="relative rounded-xl overflow-hidden border border-slate-300 bg-black max-w-sm">
          <video ref={videoRef} className="w-full h-48 object-cover" muted playsInline />
          <button type="button" onClick={stopCamera} className="absolute top-2 right-2 p-1 rounded-full bg-black/60 text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
