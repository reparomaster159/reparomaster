import { useEffect, useMemo, useState } from 'react';
import { ChevronRight, ClipboardList, MapPin, Plus, Search, Trash2, Wrench, X } from 'lucide-react';
import { useAuth } from '@/data/auth';
import { displayCodeFor, useApp } from '@/data/store';
import { serviceOrderStatus } from '@/data/types';
import { formatBR } from '@/lib/dates';
import { formatCity } from '@/lib/format';
import { buildServiceOrderData } from '@/lib/report';
import PageHeader from '@/components/PageHeader';
import EmptyState from '@/components/EmptyState';
import ServiceOrderForm from '@/components/ServiceOrderForm';
import ServiceOrderExecuteForm from '@/components/ServiceOrderExecuteForm';
import ServiceOrderReport from '@/components/ServiceOrderReport';
import { secondaryButtonClass } from '@/components/formStyles';

const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

export default function ServiceOrderScreen() {
  const {
    serviceOrders,
    getClient,
    deleteServiceOrder,
    companyFooter,
    goBack,
    pendingOrderId,
    clearPending,
  } = useApp();
  const { isAdmin } = useAuth();
  const [showForm, setShowForm] = useState(false);
  const [showLocate, setShowLocate] = useState(false);
  const [locateTerm, setLocateTerm] = useState('');
  const [detailId, setDetailId] = useState<string | null>(null);
  const [executing, setExecuting] = useState(false);
  const [notice, setNotice] = useState('');
  const [viewing, setViewing] = useState<string | null>(null);
  const detail = detailId ? serviceOrders.find((o) => o.id === detailId) : undefined;
  const detailOpen = detail ? serviceOrderStatus(detail) === 'aberta' : false;

  // Vindo do sininho: abrir a ordem direto para executar
  useEffect(() => {
    if (!pendingOrderId) return;
    const target = serviceOrders.find((o) => o.id === pendingOrderId);
    if (target) {
      setDetailId(target.id);
      setShowForm(false);
      setShowLocate(false);
      setExecuting(serviceOrderStatus(target) === 'aberta');
      setNotice('');
      clearPending();
      window.scrollTo(0, 0);
    }
  }, [pendingOrderId, serviceOrders, clearPending]);

  const locateResults = useMemo(() => {
    const term = normalize(locateTerm.trim());
    if (!term) return [];
    return serviceOrders.filter((order) => {
      const client = getClient(order.clientId);
      const code = displayCodeFor(serviceOrders, order, 'OS');
      const haystack = normalize(`${client?.name ?? ''} ${code} ${order.date}`);
      return haystack.includes(term) || normalize(code).includes(term);
    });
  }, [locateTerm, serviceOrders, getClient]);

  async function handleDelete(id: string) {
    if (!window.confirm('Excluir esta ordem de serviço?')) return;
    const result = await deleteServiceOrder(id);
    setDetailId(null);
    setExecuting(false);
    setNotice(result ?? 'Ordem de serviço excluída.');
  }

  function openDetail(id: string) {
    const order = serviceOrders.find((o) => o.id === id);
    setDetailId(id);
    setExecuting(order ? serviceOrderStatus(order) === 'aberta' : false);
    setShowForm(false);
    setShowLocate(false);
    setNotice('');
    window.scrollTo(0, 0);
  }

  if (detail) {
    const client = getClient(detail.clientId);
    const code = displayCodeFor(serviceOrders, detail, 'OS');
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Ordem de serviço"
          title={code || 'Cadastro'}
          onBack={() => {
            setDetailId(null);
            setExecuting(false);
            setNotice('');
          }}
        />
        {notice && (
          <p className="rounded-xl bg-green-500/15 px-4 py-3 text-sm text-green-200 ring-1 ring-green-500/40">{notice}</p>
        )}

        {executing || detailOpen ? (
          <>
            <p className="rounded-xl bg-amber-400/15 px-4 py-3 text-sm font-semibold text-amber-200 ring-1 ring-amber-400/40">
              Serviço aberto — ainda não executado.
            </p>
            <div className="space-y-3 rounded-2xl bg-petrol-card p-5 ring-1 ring-petrol-line">
              <p className="font-semibold text-white">{client?.name ?? 'Cliente removido'}</p>
              {client && (
                <p className="flex items-center gap-1.5 text-sm text-slate-400">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  {formatCity(client) || 'Cidade não informada'}
                </p>
              )}
              <p className="text-sm text-slate-300">
                {formatBR(detail.date)}
                {detail.time ? ` às ${detail.time}` : ''}
              </p>
              <p className="whitespace-pre-wrap break-words text-sm text-slate-300">{detail.reportedProblem}</p>
            </div>
            <ServiceOrderExecuteForm
              order={detail}
              onSaved={() => {
                setExecuting(false);
                setNotice('Serviço executado. Agora você pode imprimir ou exportar o PDF.');
                window.scrollTo(0, 0);
              }}
              onCancel={() => setExecuting(false)}
            />
          </>
        ) : (
          <>
            <ServiceOrderReport
              data={buildServiceOrderData(detail, getClient(detail.clientId), companyFooter)}
              onPhoto={setViewing}
            />
            <button
              type="button"
              onClick={() => setExecuting(true)}
              className={`${secondaryButtonClass} w-full`}
            >
              <Wrench className="h-4 w-4" />
              Executar novamente / alterar serviço
            </button>
          </>
        )}

        {isAdmin && (
          <button
            type="button"
            onClick={() => void handleDelete(detail.id)}
            className={`${secondaryButtonClass} w-full text-red-300`}
          >
            <Trash2 className="h-4 w-4" />
            Excluir ordem de serviço
          </button>
        )}
        {viewing && <PhotoViewer src={viewing} onClose={() => setViewing(null)} />}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Manutenção"
        title="Ordem de serviço"
        onBack={goBack}
        action={
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setShowLocate((v) => !v);
                setShowForm(false);
                setNotice('');
              }}
              className={secondaryButtonClass}
            >
              {showLocate ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
              Localizar
            </button>
            <button
              type="button"
              onClick={() => {
                setShowForm((v) => !v);
                setShowLocate(false);
                setNotice('');
              }}
              className={secondaryButtonClass}
            >
              {showForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {showForm ? 'Fechar' : 'Nova'}
            </button>
          </div>
        }
      />

      {showLocate && (
        <div className="space-y-3 rounded-2xl bg-petrol-card p-5 ring-1 ring-petrol-line">
          <label htmlFor="os-localizar" className="block text-sm font-semibold text-slate-200">
            Localizar ordem de serviço
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              id="os-localizar"
              type="search"
              value={locateTerm}
              onChange={(e) => setLocateTerm(e.target.value)}
              placeholder="Digite o nome do cliente ou o número, ex.: OS1"
              autoComplete="off"
              className="w-full rounded-xl border border-petrol-line bg-petrol px-4 py-3.5 pl-11 text-base text-white placeholder:text-slate-500 focus:border-accent focus:outline-none"
            />
          </div>
          <p className="text-xs text-slate-400">
            A data aparece junto porque o mesmo cliente pode ter várias ordens de serviço.
          </p>
          {locateTerm.trim() !== '' && (
            <ul className="space-y-2">
              {locateResults.length === 0 ? (
                <li className="text-sm text-slate-400">Nenhuma ordem encontrada.</li>
              ) : (
                locateResults.map((order) => {
                  const client = getClient(order.clientId);
                  const code = displayCodeFor(serviceOrders, order, 'OS');
                  const status = serviceOrderStatus(order);
                  return (
                    <li key={order.id}>
                      <button
                        type="button"
                        onClick={() => openDetail(order.id)}
                        className="block w-full rounded-xl bg-petrol p-4 text-left ring-1 ring-petrol-line hover:bg-petrol-soft"
                      >
                        <span className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-white">
                            {code} · {client?.name ?? 'Cliente removido'}
                          </span>
                          <span
                            className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                              status === 'aberta'
                                ? 'bg-amber-400/15 text-amber-200 ring-1 ring-amber-400/40'
                                : 'bg-green-500/15 text-green-200 ring-1 ring-green-500/40'
                            }`}
                          >
                            {status === 'aberta' ? 'Aberta' : 'Executada'}
                          </span>
                        </span>
                        <span className="mt-1 block text-sm text-slate-400">
                          {client ? formatCity(client) : 'Cidade não informada'} · {formatBR(order.date)}
                          {order.time ? ` às ${order.time}` : ''}
                        </span>
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          )}
        </div>
      )}

      {showForm && (
        <ServiceOrderForm
          onSaved={(id, executed) => {
            setShowForm(false);
            if (!executed) {
              setNotice('Ordem salva como aberta. Ela aparece no sininho para executar depois.');
            } else {
              setNotice('Ordem de serviço gerada e salva.');
              setDetailId(id);
            }
            window.scrollTo(0, 0);
          }}
        />
      )}

      {notice && (
        <p className="rounded-xl bg-green-500/15 px-4 py-3 text-sm text-green-200 ring-1 ring-green-500/40">{notice}</p>
      )}

      {serviceOrders.length === 0 ? (
        <EmptyState icon={ClipboardList} text="Nenhuma ordem de serviço registrada ainda. Toque em “Nova” para começar." />
      ) : (
        <ul className="space-y-3">
          {serviceOrders.map((order) => {
            const client = getClient(order.clientId);
            const city = client ? formatCity(client) : '';
            const code = displayCodeFor(serviceOrders, order, 'OS');
            const status = serviceOrderStatus(order);
            return (
              <li key={order.id} className="rounded-2xl bg-petrol-card p-5 ring-1 ring-petrol-line">
                <button
                  type="button"
                  onClick={() => openDetail(order.id)}
                  aria-label={`Abrir ordem de serviço de ${client?.name ?? 'cliente removido'}`}
                  className="block w-full text-left"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold leading-snug text-white">
                        {code ? `${code} · ` : ''}
                        {client?.name ?? 'Cliente removido'}
                      </p>
                      {city && (
                        <p className="mt-0.5 flex items-center gap-1.5 text-sm text-slate-400">
                          <MapPin className="h-3.5 w-3.5 shrink-0" />
                          {city}
                        </p>
                      )}
                    </div>
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          status === 'aberta'
                            ? 'bg-amber-400/15 text-amber-200 ring-1 ring-amber-400/40'
                            : 'bg-green-500/15 text-green-200 ring-1 ring-green-500/40'
                        }`}
                      >
                        {status === 'aberta' ? 'Aberta' : 'Executada'}
                      </span>
                      <span className="rounded-full bg-accent/15 px-3 py-1 text-xs font-semibold text-accent ring-1 ring-accent/40">
                        {formatBR(order.date)}
                        {order.time ? ` · ${order.time}` : ''}
                      </span>
                    </span>
                  </div>
                  {order.reportedProblem && (
                    <p className="mt-3 line-clamp-2 whitespace-pre-wrap break-words text-sm text-slate-300">
                      {order.reportedProblem}
                    </p>
                  )}
                  <p className="mt-3 flex items-center gap-1 text-xs font-semibold text-accent">
                    {status === 'aberta' ? 'Executar ordem' : 'Ver ordem completa'}
                    <ChevronRight className="h-3.5 w-3.5" />
                  </p>
                </button>
                <div className="mt-4 flex items-center justify-between gap-3 border-t border-petrol-line pt-3">
                  <span />
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => void handleDelete(order.id)}
                      aria-label="Excluir ordem de serviço"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-red-300 ring-1 ring-petrol-line"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {viewing && <PhotoViewer src={viewing} onClose={() => setViewing(null)} />}
    </div>
  );
}

function PhotoViewer({ src, onClose }: { src: string; onClose: () => void }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Foto ampliada"
      onClick={onClose}
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/90 p-4"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Fechar foto"
        className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-petrol-card text-white ring-1 ring-petrol-line"
      >
        <X className="h-5 w-5" />
      </button>
      <img src={src} alt="Foto ampliada" className="max-h-full max-w-full rounded-xl object-contain" />
    </div>
  );
}
