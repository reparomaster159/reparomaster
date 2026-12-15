import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useAuth } from '@/data/auth';
import { useApp } from '@/data/store';
import type { Maintenance } from '@/data/types';
import { formatBR, nowTime, todayISO } from '@/lib/dates';
import PhotoPicker from '@/components/PhotoPicker';
import { errorClass, fieldClass, labelClass, primaryButtonClass } from '@/components/formStyles';

interface CorretivaFormProps {
  record?: Maintenance; // quando vem preenchido, o administrador está alterando uma corretiva já gerada
  initialPreventiveId?: string; // vinda do sininho: executar essa preventiva
  onSaved: (id: string) => void;
  onPhoto: (src: string) => void;
}

const MAX_PHOTOS = 4;
const readOnlyFieldClass = `${fieldClass} cursor-not-allowed select-none opacity-70`;

export default function CorretivaForm({ record, initialPreventiveId, onSaved, onPhoto }: CorretivaFormProps) {
  const { clients, maintenances, getClient, addCorretiva, updateCorretiva, goTo } = useApp();
  const { isAdmin } = useAuth();
  const editing = Boolean(record);

  const preventivas = useMemo(() => maintenances.filter((m) => m.kind === 'preventiva'), [maintenances]);
  // Só aparecem clientes que já têm manutenção preventiva cadastrada
  const clientOptions = useMemo(() => {
    const ids = new Set(preventivas.map((m) => m.clientId));
    return clients.filter((c) => ids.has(c.id)).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }, [clients, preventivas]);

  const [clientId, setClientId] = useState(record?.clientId ?? '');
  const [preventiveId, setPreventiveId] = useState(record?.preventiveId ?? '');

  // Vinda do sininho: já vem com a preventiva (e o cliente dela) escolhida
  useEffect(() => {
    if (!initialPreventiveId || record) return;
    const target = maintenances.find((m) => m.id === initialPreventiveId && m.kind === 'preventiva');
    if (!target) return;
    setClientId(target.clientId);
    setPreventiveId(target.id);
  }, [initialPreventiveId, record, maintenances]);
  const [service, setService] = useState(record?.service ?? '');
  const [photos, setPhotos] = useState<string[]>(record?.photos ?? []);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Mantém a hora na tela andando (só para mostrar; quem grava é o servidor)
  const [, setTick] = useState(0);
  useEffect(() => {
    if (editing) return;
    const timer = window.setInterval(() => setTick((n) => n + 1), 15000);
    return () => window.clearInterval(timer);
  }, [editing]);

  const date = record ? record.date : todayISO();
  const time = record ? record.time : nowTime();

  const client = getClient(clientId);
  const clientPreventivas = preventivas.filter((m) => m.clientId === clientId);
  const preventive = maintenances.find((m) => m.id === preventiveId && m.kind === 'preventiva');

  function chooseClient(id: string) {
    setClientId(id);
    setError('');
    // a preventiva mais recente do cliente já vem escolhida
    const latest = preventivas.filter((m) => m.clientId === id)[0];
    setPreventiveId(latest?.id ?? '');
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (photoBusy) return setError('Aguarde o processamento da foto.');
    if (!editing && !clientId) return setError('Selecione o cliente.');
    if (!editing && !preventiveId) return setError('Escolha a preventiva do cliente.');
    if (!service.trim()) return setError('Descreva o serviço executado.');

    if (!editing && !isAdmin) {
      const ok = window.confirm(
        'Ao gerar, o serviço é finalizado e salvo. Depois disso só o administrador poderá alterar. Gerar agora?',
      );
      if (!ok) return;
    }

    setBusy(true);
    if (record) {
      const result = await updateCorretiva(record.id, { service: service.trim(), photos });
      setBusy(false);
      if (result) return setError(result);
      setError('');
      onSaved(record.id);
      return;
    }
    const { id, error: failure } = await addCorretiva({ preventiveId, service: service.trim(), photos });
    setBusy(false);
    if (failure || !id) return setError(failure ?? 'Não foi possível gerar a corretiva.');
    setError('');
    onSaved(id);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl bg-petrol-card p-5 ring-1 ring-petrol-line">
      {/* Cliente (vem da preventiva) */}
      <div>
        <label htmlFor="cor-cliente" className={labelClass}>Cliente</label>
        {editing ? (
          <input id="cor-cliente" readOnly tabIndex={-1} value={client?.name ?? 'Cliente removido'} className={readOnlyFieldClass} />
        ) : (
          <select id="cor-cliente" value={clientId} onChange={(e) => chooseClient(e.target.value)} className={fieldClass}>
            <option value="">Selecione o cliente</option>
            {clientOptions.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        )}
        {!editing && clientOptions.length === 0 && (
          <p className="mt-2 text-xs text-slate-400">
            Nenhum cliente tem manutenção preventiva cadastrada ainda. A corretiva parte da preventiva: peça ao
            administrador para cadastrá-la primeiro.
          </p>
        )}
        {!editing && clientPreventivas.length > 1 && (
          <div className="mt-3">
            <label htmlFor="cor-prev" className="block text-xs font-semibold text-slate-300">Preventiva do cliente</label>
            <select id="cor-prev" value={preventiveId} onChange={(e) => setPreventiveId(e.target.value)} className={fieldClass}>
              {clientPreventivas.map((m) => (
                <option key={m.id} value={m.id}>Cadastrada em {formatBR(m.date)}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Dados da preventiva */}
      {client && preventive && (
        <div className="space-y-4 rounded-xl bg-petrol/60 p-4 ring-1 ring-petrol-line">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Dados da preventiva</p>
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-xs text-slate-400">Nome do cliente</dt>
              <dd className="font-semibold text-white">{client.name}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Data de cadastro da preventiva</dt>
              <dd className="font-semibold text-white">{formatBR(preventive.date)}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Produtos cadastrados na preventiva</dt>
              <dd>
                {preventive.items.length === 0 ? (
                  <span className="text-slate-400">Nenhum produto.</span>
                ) : (
                  <ul className="mt-1 space-y-1">
                    {preventive.items.map((item, index) => (
                      <li key={`${item.productId}-${index}`} className="text-slate-200">
                        {item.productName || 'Produto removido'}
                      </li>
                    ))}
                  </ul>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Foto cadastrada na preventiva</dt>
              <dd>
                {preventive.photos.length === 0 ? (
                  <span className="text-slate-400">Sem foto cadastrada.</span>
                ) : (
                  <ul className="mt-2 grid grid-cols-2 gap-2">
                    {preventive.photos.map((src, index) => (
                      <li key={index}>
                        <button
                          type="button"
                          onClick={() => onPhoto(src)}
                          aria-label={`Ampliar foto ${index + 1} da preventiva`}
                          className="block aspect-[4/3] w-full overflow-hidden rounded-lg ring-1 ring-petrol-line"
                        >
                          <img src={src} alt={`Foto ${index + 1} da preventiva`} className="h-full w-full object-cover" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </dd>
            </div>
          </dl>
        </div>
      )}
      {editing && !preventive && (
        <p className="text-xs text-slate-400">Esta corretiva não está ligada a uma preventiva.</p>
      )}

      {/* Data e hora: automáticas, sem alteração */}
      <div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="cor-data" className={labelClass}>Data</label>
            <input id="cor-data" readOnly tabIndex={-1} aria-readonly="true" value={formatBR(date)} className={readOnlyFieldClass} />
          </div>
          <div>
            <label htmlFor="cor-hora" className={labelClass}>Hora</label>
            <input id="cor-hora" readOnly tabIndex={-1} aria-readonly="true" value={time || '--:--'} className={readOnlyFieldClass} />
          </div>
        </div>
      </div>

      <div>
        <label htmlFor="cor-servico" className={labelClass}>Serviço executado</label>
        <textarea
          id="cor-servico"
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

      {!editing && clientOptions.length === 0 ? (
        <button type="button" onClick={() => goTo('manutencao', 'preventiva')} className="text-sm font-semibold text-accent">
          Ver manutenções preventivas
        </button>
      ) : (
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={photoBusy || busy}
            className={`${primaryButtonClass} !w-auto px-10 disabled:opacity-60`}
          >
            {busy ? 'Salvando...' : editing ? 'Salvar alterações' : 'GERAR'}
          </button>
        </div>
      )}
    </form>
  );
}
