import { useState } from 'react';
import { ChevronRight, ClipboardList, MapPin, Plus, Trash2, X } from 'lucide-react';
import { useAuth } from '@/data/auth';
import { useApp } from '@/data/store';
import { formatBR } from '@/lib/dates';
import { formatCity } from '@/lib/format';
import { buildServiceOrderData } from '@/lib/report';
import PageHeader from '@/components/PageHeader';
import EmptyState from '@/components/EmptyState';
import ServiceOrderForm from '@/components/ServiceOrderForm';
import ServiceOrderReport from '@/components/ServiceOrderReport';
import { secondaryButtonClass } from '@/components/formStyles';

export default function ServiceOrderScreen() {
  const { serviceOrders, getClient, deleteServiceOrder, companyFooter, goBack } = useApp();
  const { isAdmin } = useAuth();
  const [showForm, setShowForm] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [viewing, setViewing] = useState<string | null>(null);
  const detail = detailId ? serviceOrders.find((o) => o.id === detailId) : undefined;

  async function handleDelete(id: string) {
    if (!window.confirm('Excluir esta ordem de serviço?')) return;
    const result = await deleteServiceOrder(id);
    setDetailId(null);
    setNotice(result ?? 'Ordem de serviço excluída.');
  }

  if (detail) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Ordem de serviço"
          title="Cadastro"
          onBack={() => {
            setDetailId(null);
            setNotice('');
          }}
        />
        {notice && (
          <p className="rounded-xl bg-green-500/15 px-4 py-3 text-sm text-green-200 ring-1 ring-green-500/40">{notice}</p>
        )}
        <ServiceOrderReport
          data={buildServiceOrderData(detail, getClient(detail.clientId), companyFooter)}
          onPhoto={setViewing}
        />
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
          <button
            type="button"
            onClick={() => {
              setShowForm((v) => !v);
              setNotice('');
            }}
            className={secondaryButtonClass}
          >
            {showForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {showForm ? 'Fechar' : 'Nova'}
          </button>
        }
      />

      {showForm && (
        <ServiceOrderForm
          onSaved={(id) => {
            // GERAR: salvou, agora mostra o resultado completo (com imprimir e exportar)
            setShowForm(false);
            setNotice('Ordem de serviço gerada e salva.');
            setDetailId(id);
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
            return (
              <li key={order.id} className="rounded-2xl bg-petrol-card p-5 ring-1 ring-petrol-line">
                <button
                  type="button"
                  onClick={() => setDetailId(order.id)}
                  aria-label={`Abrir ordem de serviço de ${client?.name ?? 'cliente removido'}`}
                  className="block w-full text-left"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold leading-snug text-white">{client?.name ?? 'Cliente removido'}</p>
                      {city && (
                        <p className="mt-0.5 flex items-center gap-1.5 text-sm text-slate-400">
                          <MapPin className="h-3.5 w-3.5 shrink-0" />
                          {city}
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 rounded-full bg-accent/15 px-3 py-1 text-xs font-semibold text-accent ring-1 ring-accent/40">
                      {formatBR(order.date)}
                      {order.time ? ` · ${order.time}` : ''}
                    </span>
                  </div>
                  {order.reportedProblem && (
                    <p className="mt-3 line-clamp-2 whitespace-pre-wrap break-words text-sm text-slate-300">
                      {order.reportedProblem}
                    </p>
                  )}
                  <p className="mt-3 flex items-center gap-1 text-xs font-semibold text-accent">
                    Ver ordem completa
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
