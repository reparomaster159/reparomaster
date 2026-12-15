import { useRef, useState } from 'react';
import { Camera, Image as ImageIcon, X } from 'lucide-react';
import { errorClass, labelClass, secondaryButtonClass } from '@/components/formStyles';
import { fileToDataUrl } from '@/lib/image';

interface PhotoPickerProps {
  label?: string;
  photos: string[];
  onChange: (photos: string[]) => void;
  max?: number;
  onBusyChange?: (busy: boolean) => void;
}

// Fotos do serviço: tirar na hora pela câmera do celular ou buscar na galeria
export default function PhotoPicker({ label = 'Foto', photos, onChange, max = 4, onBusyChange }: PhotoPickerProps) {
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleFiles(files: File[]) {
    if (files.length === 0) return;
    const room = max - photos.length;
    if (room <= 0) return setError(`O limite é de ${max} fotos.`);
    setError('');
    setBusy(true);
    onBusyChange?.(true);
    try {
      const urls = await Promise.all(files.slice(0, room).map((file) => fileToDataUrl(file, 800, 0.72)));
      onChange([...photos, ...urls].slice(0, max));
      if (files.length > room) setError(`O limite é de ${max} fotos.`);
    } catch {
      setError('Não foi possível usar uma das imagens. Tente outra foto.');
    } finally {
      setBusy(false);
      onBusyChange?.(false);
    }
  }

  return (
    <div>
      <span className={labelClass}>{label}</span>

      {photos.length > 0 && (
        <ul className="mt-3 grid grid-cols-2 gap-2">
          {photos.map((src, index) => (
            <li key={index} className="relative aspect-[4/3] overflow-hidden rounded-xl ring-1 ring-petrol-line">
              <img src={src} alt={`Foto ${index + 1}`} className="h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => onChange(photos.filter((_, i) => i !== index))}
                aria-label={`Remover foto ${index + 1}`}
                className="absolute right-1 top-1 flex h-9 w-9 items-center justify-center rounded-full bg-petrol/90 text-red-300 ring-1 ring-petrol-line"
              >
                <X className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {photos.length < max && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" disabled={busy} onClick={() => cameraRef.current?.click()} className={`${secondaryButtonClass} disabled:opacity-60`}>
            <Camera className="h-4 w-4" />
            Tirar foto
          </button>
          <button type="button" disabled={busy} onClick={() => galleryRef.current?.click()} className={`${secondaryButtonClass} disabled:opacity-60`}>
            <ImageIcon className="h-4 w-4" />
            Galeria
          </button>
        </div>
      )}
      {busy && <p className="mt-2 text-xs text-slate-400">Processando a foto...</p>}

      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = '';
          void handleFiles(files);
        }}
      />
      <input
        ref={galleryRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = '';
          void handleFiles(files);
        }}
      />

      <p className="mt-2 text-xs text-slate-400">Até {max} fotos. Tire na hora ou escolha da galeria do celular.</p>
      {error && <p className={`${errorClass} mt-2`}>{error}</p>}
    </div>
  );
}
