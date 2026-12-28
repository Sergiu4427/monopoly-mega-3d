import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, X } from 'lucide-react';

interface QrInviteModalProps {
  open: boolean;
  roomCode: string;
  onClose: () => void;
}

export function QrInviteModal({ open, roomCode, onClose }: QrInviteModalProps) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const shareUrl = `${window.location.origin}${window.location.pathname}?room=${roomCode}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Invită jucători"
        className="hud-panel-solid w-full max-w-xs rounded-2xl p-5 text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-studio-ink">Invită jucători</h3>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-studio-border bg-white text-studio-muted hover:text-studio-ink"
            aria-label="Închide fereastra QR"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-2 text-2xl font-extrabold tracking-[0.26em] text-studio-emerald tabular-nums">
          {roomCode}
        </div>

        <div className="mx-auto my-3 inline-flex rounded-2xl border border-studio-border bg-white p-3">
          <QRCodeSVG value={shareUrl} size={156} bgColor="#FFFFFF" fgColor="#1D5B3A" level="M" />
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-studio-emerald px-3 py-2 text-xs font-bold text-white hover:bg-studio-emeraldDark"
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'Link copiat' : 'Copiază link cameră'}
        </button>
      </div>
    </div>
  );
}
