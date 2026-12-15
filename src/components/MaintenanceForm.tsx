import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { ImagePlus, MapPin, Phone, Plus, X } from 'lucide-react';
import { nextCodeFor, useApp } from '@/data/store';
import { PRODUCT_CATEGORIES, PRODUCT_META } from '@/data/categories';
import type { Maintenance, MaintenanceKind } from '@/data/types';
import { addDays, formatInterval, todayISO } from '@/lib/dates';
import { formatCity } from '@/lib/format';
import { fileToDataUrl } from '@/lib/image';
import { errorClass, fieldClass, labelClass, primaryButtonClass, secondaryButtonClass } from '@/components/formStyles';

interface Row {
  key: number;
  productId: string;
}

interface MaintenanceFormProps {
  kind: MaintenanceKind;
  record?: Maintenance; // quando vem preenchido, o formulário altera esse registro (só o administrador)
  onSaved: () => void;
}

const MAX_PHOTOS = 6;

const dateFieldClass = `${fieldClass} [color-scheme:dark]`;

export default function MaintenanceForm({ kind, record, onSaved }: MaintenanceFormProps) {
  const { clients, products, maintenances, getClient, addMaintenance, updateMaintenance, goTo } = useApp();
  const editing = Boolean(record);

  const keySeq = useRef(1);
  const newRow = (): Row => ({ key: keySeq.current++, productId: '' });

  const [busy, setBusy] = useState(false);
  const [date, setDate] = useState(record?.date ?? todayISO());
  const [clientId, setClientId] = useState(record?.clientId ?? '');
  const [rows, setRows] = useState<Row[]>(() => {
    // na alteração, só entram os produtos que ainda existem (o histórico dos removidos fica de fora)
    const existing = (record?.items ?? []).filter((i) => i.productId);
    if (existing.length === 0) return [newRow()];
    return existing.map((i) => ({ key: keySeq.current++, productId: i.productId }));
  });
  const [nextDate, setNextDate] = useState(record?.nextDate ?? '');
  const [photos, setPhotos] = useState<string[]>(record?.photos ?? []);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [error, setError] = useState('');

  const client = getClient(clientId);
  const interval = formatInterval(date, nextDate);

  const updateRow = (key: number, patch: Partial<Row>) =>
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const removeRow = (key: number) => setRows((prev) => prev.filter((r) => r.key !== key));
  const addRow = () => setRows((prev) => [...prev, newRow()]);

  async function handlePhotos(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;
    const room = MAX_PHOTOS - photos.length;
    setPhotoBusy(true);
    setError('');
    try {
      const urls = await Promise.all(files.slice(0, room).map((file) => fileToDataUrl(file, 640, 0.7)));
      setPhotos((prev) => [...prev, ...urls].slice(0, MAX_PHOTOS));
      if (files.length > room) setError(`O limite é de ${MAX_PHOTOS} fotos por manutenção.`);
    } catch {
      setError('Não foi possível usar uma das imagens. Tente outra foto.');
    } finally {
      setPhotoBusy(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();

    if (photoBusy) return setError('Aguarde o processamento das fotos.');

    if (!date) return setError('Informe a data da manutenção.');
    if (!clientId) return setError('Selecione o cliente.');

    const items: { productId: string }[] = rows.filter((r) => r.productId).map((r) => ({ productId: r.productId }));

    if (nextDate && nextDate <= date) {
      return setError('A próxima data precisa ser depois da data da manutenção.');
    }

    setBusy(true);
    const payload = { kind, date, clientId, items, nextDate, photos };
    const result = record ? await updateMaintenance(record.id, payload) : await addMaintenance(payload);
    setBusy(false);
    if (result) return setError(result);

    setError('');
    onSaved();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl bg-petrol-card p-5 ring-1 ring-petrol-line">
      {!editing && kind === 'preventiva' && (
        <p className="rounded-xl bg-petrol px-4 py-3 text-sm text-slate-200 ring-1 ring-petrol-line">
          Número da preventiva:{' '}
          <span className="font-bold text-white">
            {nextCodeFor(
              maintenances.filter((m) => m.kind === 'preventiva'),
              'PR',
            )}
          </span>
          <span className="text-slate-400"> (automático)</span>
        </p>
      )}
      <div>
        <label htmlFor="man-data" className={labelClass}>Data</label>
        <input
          id="man-data"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className={dateFieldClass}
        />
      </div>

      <div>
        <label htmlFor="man-cliente" className={labelClass}>Cliente</label>
        <select
          id="man-cliente"
          value={clientId}
          onChange={(e) => setClientId(e.target.value)}
          className={fieldClass}
        >
          <option value="">Selecione o cliente</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        {clients.length === 0 && (
          <p className="mt-2 text-xs text-slate-400">
            Nenhum cliente cadastrado.{' '}
            <button type="button" onClick={() => goTo('clientes')} className="font-semibold text-accent">
              Cadastrar cliente
            </button>
          </p>
        )}
        {client && (
          <dl className="mt-3 space-y-1.5 rounded-xl bg-petrol/60 p-4 text-sm ring-1 ring-petrol-line">
            <div>
              <dt className="text-xs text-slate-400">Nome do cliente</dt>
              <dd className="font-semibold text-white">{client.name}</dd>
            </div>
            <div className="flex items-center gap-2 text-slate-300">
              <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
              <dt className="sr-only">Cidade</dt>
              <dd>{formatCity(client) || 'Cidade não informada'}</dd>
            </div>
            <div className="flex items-center gap-2 text-slate-300">
              <Phone className="h-4 w-4 shrink-0 text-slate-400" />
              <dt className="sr-only">Telefone</dt>
              <dd>{client.phone || 'Telefone não informado'}</dd>
            </div>
          </dl>
        )}
      </div>

      <div className="space-y-4">
        <span className={labelClass}>Produtos usados</span>
        {products.length === 0 && (
          <p className="text-xs text-slate-400">
            Nenhum produto cadastrado.{' '}
            <button type="button" onClick={() => goTo('produtos')} className="font-semibold text-accent">
              Cadastrar produto
            </button>
          </p>
        )}

        {rows.map((row, index) => {
          const usedElsewhere = new Set(rows.filter((r) => r.key !== row.key).map((r) => r.productId));

          return (
            <div key={row.key} className="flex items-start gap-3 rounded-xl bg-petrol/60 p-4 ring-1 ring-petrol-line">
              <select
                aria-label={`Produto ${index + 1}`}
                value={row.productId}
                onChange={(e) => updateRow(row.key, { productId: e.target.value })}
                className={`${fieldClass} !mt-0 flex-1`}
              >
                <option value="">Selecione o produto</option>
                {PRODUCT_CATEGORIES.map((cat) => {
                  const list = products.filter((p) => p.category === cat);
                  if (list.length === 0) return null;
                  return (
                    <optgroup key={cat} label={PRODUCT_META[cat].label}>
                      {list.map((p) => (
                        <option key={p.id} value={p.id} disabled={usedElsewhere.has(p.id)}>
                          {p.name}
                        </option>
                      ))}
                    </optgroup>
                  );
                })}
              </select>
              {rows.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeRow(row.key)}
                  aria-label={`Remover produto ${index + 1}`}
                  className="flex h-[3.25rem] w-12 shrink-0 items-center justify-center rounded-xl bg-petrol text-red-300 ring-1 ring-petrol-line"
                >
                  <X className="h-5 w-5" />
                </button>
              )}
            </div>
          );
        })}

        <button
          type="button"
          onClick={addRow}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-bold text-accent-ink shadow-lg shadow-accent/20 transition-all duration-200 active:scale-[0.98]"
        >
          <Plus className="h-5 w-5" strokeWidth={2.6} />
          Adicionar produto
        </button>
      </div>

      <div>
        <span className={labelClass}>Fotos</span>
        {photos.length > 0 && (
          <ul className="mt-3 grid grid-cols-3 gap-2">
            {photos.map((src, index) => (
              <li key={index} className="relative aspect-square overflow-hidden rounded-xl ring-1 ring-petrol-line">
                <img src={src} alt={`Foto ${index + 1}`} className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== index))}
                  aria-label={`Remover foto ${index + 1}`}
                  className="absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded-full bg-petrol/90 text-red-300 ring-1 ring-petrol-line"
                >
                  <X className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {photos.length < MAX_PHOTOS && (
          <label className={`${secondaryButtonClass} mt-3 cursor-pointer`}>
            <ImagePlus className="h-4 w-4" />
            {photoBusy ? 'Processando...' : 'Adicionar foto'}
            <input type="file" accept="image/*" multiple onChange={handlePhotos} className="sr-only" />
          </label>
        )}
        <p className="mt-2 text-xs text-slate-400">
          Opcional. Até {MAX_PHOTOS} fotos. No celular, dá para tirar a foto na hora.
        </p>
      </div>

      <div>
        <label htmlFor="man-proxima" className={labelClass}>Próxima data</label>
        <div className="flex items-start gap-3">
          <input
            id="man-proxima"
            type="date"
            min={date ? addDays(date, 1) : undefined}
            value={nextDate}
            onChange={(e) => setNextDate(e.target.value)}
            className={`${dateFieldClass} min-w-0 flex-1`}
          />
          {interval && (
            <span className="mt-2 flex min-h-[3.25rem] max-w-[45%] shrink-0 items-center rounded-xl bg-accent/15 px-3 text-center text-sm font-semibold leading-tight text-accent ring-1 ring-accent/40">
              {interval}
            </span>
          )}
        </div>
        <p className="mt-2 text-xs text-slate-400">
          Opcional. Essa data vira lembrete na tela inicial, no mês em que cair.
        </p>
      </div>

      {error && <p className={errorClass}>{error}</p>}
      <button type="submit" disabled={photoBusy || busy} className={`${primaryButtonClass} disabled:opacity-60`}>
        {editing ? 'Salvar alterações' : 'Registrar manutenção'}
      </button>
    </form>
  );
}
