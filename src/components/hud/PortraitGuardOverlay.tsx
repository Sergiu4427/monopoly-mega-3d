import { useEffect, useState } from 'react';
import { RotateCw } from 'lucide-react';

export function PortraitGuardOverlay() {
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const check = () => {
      const portrait = window.innerHeight > window.innerWidth && window.innerWidth < 768;
      setIsPortraitMobile(portrait);
      if (!portrait) {
        setDismissed(false);
      }
    };
    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, []);

  if (!isPortraitMobile || dismissed) return null;

  return (
    <div
      id="portrait-guard-overlay"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-studio-cream/95 p-6 text-center backdrop-blur-md"
    >
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-studio-border bg-studio-sage text-studio-emerald shadow-card">
        <RotateCw className="h-8 w-8" />
      </div>
      <h2 className="mt-5 max-w-xs text-lg font-extrabold text-studio-ink">
        Întoarce telefonul pe orizontală pentru modul 3D
      </h2>
      <p className="mt-2 max-w-xs text-xs leading-relaxed text-studio-muted">
        Tabla Monopoly Ediția Mega România 3D este optimizată landscape pentru vizibilitate maximă.
      </p>
      <button
        type="button"
        id="btn-continue-portrait"
        onClick={() => setDismissed(true)}
        className="mt-6 rounded-xl border border-studio-border bg-white px-4 py-2 text-xs font-bold text-studio-ink shadow-sm transition hover:bg-studio-sage/50"
      >
        Continuă oricum
      </button>
    </div>
  );
}
