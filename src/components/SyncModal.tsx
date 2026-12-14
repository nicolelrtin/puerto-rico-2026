import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Download,
  Lock,
  QrCode,
  Smartphone,
  Upload,
  X,
} from 'lucide-react';
import type { UserEdits } from '../types';
import { decryptObject, encryptObject } from '../lib/crypto';

interface SyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  edits: UserEdits;
  passphrase: string;
  onImportEdits: (nextEdits: UserEdits) => void;
  onLockApp: () => void;
}

export function SyncModal({
  isOpen,
  onClose,
  edits,
  passphrase,
  onImportEdits,
  onLockApp,
}: SyncModalProps) {
  const [syncUrl, setSyncUrl] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pasteToken, setPasteToken] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;

    async function buildSync() {
      try {
        const token = await encryptObject(edits, passphrase);
        const base = `${window.location.origin}${window.location.pathname}`;
        const fullUrl = `${base}#sync=${token}`;
        if (cancelled) return;
        setSyncUrl(fullUrl);

        if (fullUrl.length < 2600) {
          const dataUrl = await QRCode.toDataURL(fullUrl, {
            width: 240,
            margin: 2,
            color: { dark: '#163326', light: '#FAF7F0' },
          });
          if (!cancelled) setQrDataUrl(dataUrl);
        } else {
          if (!cancelled) setQrDataUrl(null);
        }
      } catch {
        if (!cancelled) setQrDataUrl(null);
      }
    }

    buildSync();
    return () => {
      cancelled = true;
    };
  }, [isOpen, edits, passphrase]);

  if (!isOpen) return null;

  const handleCopyUrl = async () => {
    if (!syncUrl) return;
    try {
      await navigator.clipboard.writeText(syncUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore
    }
  };

  const handleApplyPasted = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const raw = pasteToken.trim();
      const idx = raw.indexOf('#sync=');
      const token = idx >= 0 ? raw.slice(idx + 6) : raw;
      const decoded = await decryptObject<UserEdits>(token, passphrase);
      onImportEdits(decoded);
      setPasteToken('');
      setStatusMsg('Synced edits from link/code!');
    } catch {
      setErrorMsg('Could not decrypt sync token. Make sure it was copied in full.');
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(edits, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pr-2026-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as UserEdits;
      if (!parsed || typeof parsed !== 'object' || !parsed.bookings) {
        throw new Error('Invalid backup format');
      }
      onImportEdits(parsed);
      setStatusMsg('Imported JSON backup!');
    } catch {
      setErrorMsg('Invalid JSON backup file.');
    }
  };

  return (
    <div className="fixed inset-0 z-[1000] bg-[#141E1A]/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-[#FAF7F0] border-2 border-[#163326] rounded-2xl max-w-lg w-full max-h-[90dvh] overflow-y-auto shadow-2xl">
        <div className="h-1.5 bg-[#FFCC00]" />
        <div className="px-5 py-4 bg-[#163326] text-[#FAF7F0] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <QrCode className="w-5 h-5 text-[#FFCC00]" />
            <div>
              <h3 className="font-serif-display text-lg font-semibold">
                Device Sync &amp; Field Tools
              </h3>
              <p className="text-[11px] text-[#FAF7F0]/75">
                Transfer vault codes, Airbnb addresses &amp; checklists
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 text-[#FAF7F0]/75 hover:text-[#FFCC00] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* QR Sync */}
          <div className="rounded-xl bg-white border border-[#E5DFD2] p-4 space-y-3">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#9A6B2F]">
              1-Tap Encrypted Sync (Laptop ↔ iPhone)
            </p>
            <p className="text-xs text-[#55615B]">
              Scan this QR code with your iPhone camera (or copy the encrypted link) to copy all your saved confirmations, packing ticks, and budget edits.
            </p>

            {qrDataUrl ? (
              <div className="flex justify-center py-2">
                <img
                  src={qrDataUrl}
                  alt="Encrypted sync QR code"
                  className="rounded-xl border border-[#E5DFD2] w-48 h-48"
                />
              </div>
            ) : (
              <p className="text-xs text-[#9A6B2F] bg-[#FAF7F0] p-2.5 rounded-lg border border-[#E5DFD2]">
                Edits exceed QR size — use the Copy Encrypted Sync Link button below instead.
              </p>
            )}

            <button
              type="button"
              onClick={handleCopyUrl}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#163326] hover:bg-[#1B4332] text-[#FFCC00] text-xs font-semibold cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copied Encrypted Sync Link!' : 'Copy Encrypted Sync Link'}
            </button>
          </div>

          {/* Paste Sync Token */}
          <div className="rounded-xl bg-white border border-[#E5DFD2] p-4 space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#1F4E5F]">
              Receive Sync From Another Device
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={pasteToken}
                onChange={(e) => setPasteToken(e.target.value)}
                placeholder="Paste sync link or token…"
                className="flex-1 bg-[#FAF7F0] border border-[#D9D1C0] rounded-lg px-3 py-2 text-xs text-[#141E1A]"
              />
              <button
                type="button"
                onClick={handleApplyPasted}
                disabled={!pasteToken.trim()}
                className="px-3.5 py-2 rounded-lg bg-[#1F4E5F] text-white text-xs font-semibold disabled:opacity-45 cursor-pointer"
              >
                Apply
              </button>
            </div>
            {statusMsg && (
              <p className="text-xs font-medium text-[#2D6A4F]">{statusMsg}</p>
            )}
            {errorMsg && (
              <p className="text-xs font-medium text-[#C85A32]">{errorMsg}</p>
            )}
          </div>

          {/* iPhone Install Tip */}
          <div className="rounded-xl bg-[#163326]/5 border border-[#163326]/15 p-3.5 flex items-start gap-2.5">
            <Smartphone className="w-4 h-4 text-[#163326] shrink-0 mt-0.5" />
            <p className="text-xs text-[#141E1A]/85 leading-relaxed">
              <span className="font-semibold">Install on iPhone:</span> Open this site in Safari, tap the{' '}
              <span className="font-semibold">Share</span> icon, and choose{' '}
              <span className="font-semibold">Add to Home Screen</span>. It works offline in El Yunque, Orocovis, and Carite Forest.
            </p>
          </div>

          {/* Backup + Lock */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#E5DFD2]">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportJson}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D9D1C0] bg-white text-xs font-semibold text-[#141E1A] hover:bg-[#FAF7F0] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export JSON
              </button>
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D9D1C0] bg-white text-xs font-semibold text-[#141E1A] hover:bg-[#FAF7F0] cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Import JSON
                <input
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={(e) => handleImportJson(e.target.files?.[0])}
                />
              </label>
            </div>

            <button
              type="button"
              onClick={onLockApp}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#C85A32]/40 bg-[#FFF8F5] text-xs font-semibold text-[#9F3F1E] hover:bg-[#C85A32]/10 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              Lock App
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
