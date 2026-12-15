import { useState, type FormEvent } from 'react';
import { useApp } from '@/data/store';
import type { ServiceOrder } from '@/data/types';
import { formatBR } from '@/lib/dates';
import PhotoPicker from '@/components/PhotoPicker';
import { errorClass, fieldClass, labelClass, primaryButtonClass, secondaryButtonClass } from '@/components/formStyles';

const MAX_PHOTOS = 4;

// Executar uma ordem aberta: preencher o serviço executado (e as fotos).
// Depois de salvar, a ordem sai de "aberta" e já pode gerar o PDF.
export default function ServiceOrderExecuteForm({
  order,
  onSaved,
  onCancel,
}: {
  order: ServiceOrder;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const { updateServiceOrder } = useApp();
  const [service, setService] = useState('');
  const [photos, setPhotos] = useState<string[]>(order.photos ?? []);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (photoBusy) return setError('Aguarde o processamento da foto.');
    if (!service.trim()) return setError('Descreva o serviço executado.');
    setBusy(true);
    const result = await updateServiceOrder(order.id, { service: service.trim(), photos });
    setBusy(false);
    if (result) return setError(result);
    setError('');
    onSaved();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl bg-petrol-card p-5 ring-1 ring-petrol-line">
      <p className="rounded-xl bg-petrol px-4 py-3 text-sm text-slate-200 ring-1 ring-petrol-line">
        Problema relatado em {formatBR(order.date)}
        {order.time ? ` às ${order.time}` : ''}:{' '}
        <span className="font-semibold text-white">{order.reportedProblem}</span>
      </p>

      <div>
        <label htmlFor="os-exec-servico" className={labelClass}>
          Serviço executado *
        </label>
        <textarea
          id="os-exec-servico"
          rows={5}
          maxLength={2000}
          value={service}
          onChange={(e) => setService(e.target.value)}
          placeholder="Descreva o que foi feito no atendimento"
          className={`${fieldClass} resize-y`}
        />
      </div>

      <PhotoPicker label="Foto" photos={photos} onChange={setPhotos} max={MAX_PHOTOS} onBusyChange={setPhotoBusy} />

      {error && <p className={errorClass}>{error}</p>}

      <div className="flex gap-3">
        <button type="button" onClick={onCancel} className={`${secondaryButtonClass} flex-1`}>
          Voltar
        </button>
        <button type="submit" disabled={photoBusy || busy} className={`${primaryButtonClass} flex-1 disabled:opacity-60`}>
          {busy ? 'Salvando...' : 'EXECUTAR E GERAR PDF'}
        </button>
      </div>
    </form>
  );
}
