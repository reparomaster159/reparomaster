import { useMemo, useState, type FormEvent } from 'react';
import { MapPin, Search, X } from 'lucide-react';
import { nextCodeFor, useApp } from '@/data/store';
import { formatBR, nowTime, todayISO } from '@/lib/dates';
import { formatCity } from '@/lib/format';
import PhotoPicker from '@/components/PhotoPicker';
import { errorClass, fieldClass, labelClass, primaryButtonClass } from '@/components/formStyles';

interface ServiceOrderFormProps {
  onSaved: (id: string, executed: boolean) => void;
}

const MAX_PHOTOS = 4;
const dateFieldClass = `${fieldClass} [color-scheme:dark]`;

const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

export default function ServiceOrderForm({ onSaved }: ServiceOrderFormProps) {
  const { clients, serviceOrders, getClient, addServiceOrder, goTo } = useApp();
  const nextOsCode = nextCodeFor(serviceOrders, 'OS');

  const [search, setSearch] = useState('');
  const [clientId, setClientId] = useState('');
  const [date, setDate] = useState(todayISO());
  const [time, setTime] = useState(nowTime());
  const [problem, setProblem] = useState('');
  const [service, setService] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const client = getClient(clientId);

  // Busca nos clientes cadastrados (por nome, cidade ou documento)
  const matches = useMemo(() => {
    const term = normalize(search.trim());
    const sorted = [...clients].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    if (!term) return sorted.slice(0, 8);
    return sorted
      .filter((c) => normalize(`${c.name} ${c.city} ${c.document}`).includes(term))
      .slice(0, 8);
  }, [clients, search]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (photoBusy) return setError('Aguarde o processamento da foto.');
    if (!clientId) return setError('Selecione o cliente.');
    if (!date) return setError('Informe a data.');
    if (!time) return setError('Informe a hora.');
    if (!problem.trim()) return setError('Descreva o problema relatado pelo cliente.');
    // O servico executado e opcional aqui: vazio, a ordem fica aberta para executar depois.

    setBusy(true);
    const { id, error: failure } = await addServiceOrder({
      clientId,
      date,
      time,
      reportedProblem: problem.trim(),
      service: service.trim(),
      photos,
    });
    setBusy(false);
    if (failure || !id) return setError(failure ?? 'Não foi possível gerar a ordem de serviço.');
    setError('');
    onSaved(id, service.trim() !== '');
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl bg-petrol-card p-5 ring-1 ring-petrol-line">
      <p className="rounded-xl bg-petrol px-4 py-3 text-sm text-slate-200 ring-1 ring-petrol-line">
        Número da ordem: <span className="font-bold text-white">{nextOsCode}</span>
        <span className="text-slate-400"> (automático)</span>
      </p>
      <div>
        <label htmlFor="os-cliente" className={labelClass}>Selecione o cliente</label>

        {client ? (
          <div className="mt-2 rounded-xl bg-petrol/60 p-4 text-sm ring-1 ring-petrol-line">
            <div className="flex items-start justify-between gap-3">
              <p className="font-semibold text-white">{client.name}</p>
              <button
                type="button"
                onClick={() => setClientId('')}
                aria-label="Trocar cliente"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-petrol text-slate-300 ring-1 ring-petrol-line"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 flex items-start gap-2 text-slate-300">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              <span>
                <span className="block">
                  {[client.address, client.number, client.district].filter(Boolean).join(', ') || 'Endereço não informado'}
                </span>
                <span className="block">{formatCity(client) || 'Cidade não informada'}</span>
              </span>
            </p>
          </div>
        ) : (
          <>
            <div className="relative">
              <Search className="pointer-events-none absolute left-4 top-1/2 mt-1 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                id="os-cliente"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar cliente pelo nome"
                autoComplete="off"
                className={`${fieldClass} pl-11`}
              />
            </div>
            {clients.length === 0 ? (
              <p className="mt-2 text-xs text-slate-400">
                Nenhum cliente cadastrado.{' '}
                <button type="button" onClick={() => goTo('clientes')} className="font-semibold text-accent">
                  Cadastrar cliente
                </button>
              </p>
            ) : matches.length === 0 ? (
              <p className="mt-2 text-xs text-slate-400">Nenhum cliente encontrado.</p>
            ) : (
              <ul className="mt-2 overflow-hidden rounded-xl ring-1 ring-petrol-line">
                {matches.map((c) => (
                  <li key={c.id} className="border-b border-petrol-line last:border-b-0">
                    <button
                      type="button"
                      onClick={() => {
                        setClientId(c.id);
                        setError('');
                      }}
                      className="block w-full bg-petrol px-4 py-3 text-left hover:bg-petrol-soft"
                    >
                      <span className="block text-sm font-semibold text-white">{c.name}</span>
                      <span className="block text-xs text-slate-400">{formatCity(c) || 'Cidade não informada'}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="os-data" className={labelClass}>Data</label>
          <input id="os-data" type="date" value={date} onChange={(e) => setDate(e.target.value)} className={dateFieldClass} />
        </div>
        <div>
          <label htmlFor="os-hora" className={labelClass}>Hora</label>
          <input id="os-hora" type="time" value={time} onChange={(e) => setTime(e.target.value)} className={dateFieldClass} />
        </div>
      </div>

      <div>
        <label htmlFor="os-problema" className={labelClass}>Problema relatado pelo cliente</label>
        <textarea
          id="os-problema"
          rows={4}
          maxLength={2000}
          value={problem}
          onChange={(e) => setProblem(e.target.value)}
          placeholder="O que o cliente relatou"
          className={`${fieldClass} resize-y`}
        />
      </div>

      <div>
        <label htmlFor="os-servico" className={labelClass}>Serviço executado (opcional)</label>
        <textarea
          id="os-servico"
          rows={5}
          maxLength={2000}
          value={service}
          onChange={(e) => setService(e.target.value)}
          placeholder="Só preencha se já executou. Se deixar vazio, a ordem fica aberta."
          className={`${fieldClass} resize-y`}
        />
      </div>

      <PhotoPicker label="Foto" photos={photos} onChange={setPhotos} max={MAX_PHOTOS} onBusyChange={setPhotoBusy} />

      {error && <p className={errorClass}>{error}</p>}

      <div className="flex justify-end">
        <button type="submit" disabled={photoBusy || busy} className={`${primaryButtonClass} !w-auto px-10 disabled:opacity-60`}>
          {busy ? 'Salvando...' : service.trim() ? 'GERAR' : 'SALVAR ORDEM ABERTA'}
        </button>
      </div>
      <p className="text-xs text-slate-400">
        {service.trim()
          ? `Ao gerar, a ordem é salva (${formatBR(date)}) e você escolhe imprimir ou exportar.`
          : `Sem o serviço executado, a ordem é salva como aberta (${formatBR(date)}) e aparece no sininho para executar depois.`}
      </p>
    </form>
  );
}
