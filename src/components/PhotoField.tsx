import { useRef, useState } from 'react';
import { Camera, Image as ImageIcon, X } from 'lucide-react';
import Avatar from '@/components/Avatar';
import { errorClass, labelClass, secondaryButtonClass } from '@/components/formStyles';
import { fileToDataUrl } from '@/lib/image';

interface PhotoFieldProps {
  name: string; // nome digitado (para as iniciais)
  value: string;
  onChange: (value: string) => void;
}

// Foto da pessoa: tirar na hora pela câmera ou escolher da galeria
export default function PhotoField({ name, value, onChange }: PhotoFieldProps) {
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError('');
    try {
      onChange(await fileToDataUrl(file, 320, 0.8));
    } catch {
      setError('Não foi possível usar essa imagem. Tente outra.');
    }
  }

  return (
    <div>
      <span className={labelClass}>Foto</span>
      <div className="mt-2 flex items-center gap-4">
        <Avatar name={name || 'Foto'} photo={value} size={72} />
        <div className="flex flex-1 flex-wrap gap-2">
          <button type="button" onClick={() => cameraRef.current?.click()} className={secondaryButtonClass}>
            <Camera className="h-4 w-4" />
            Tirar foto
          </button>
          <button type="button" onClick={() => galleryRef.current?.click()} className={secondaryButtonClass}>
            <ImageIcon className="h-4 w-4" />
            Galeria
          </button>
          {value && (
            <button type="button" onClick={() => onChange('')} className={`${secondaryButtonClass} text-red-300`} aria-label="Remover foto">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="user"
        className="hidden"
        onChange={(e) => {
          void handleFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <input
        ref={galleryRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void handleFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      {error && <p className={`${errorClass} mt-2`}>{error}</p>}
    </div>
  );
}
