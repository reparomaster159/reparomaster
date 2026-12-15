import { useMemo, useState } from 'react';
import { Bell, ChevronRight, MapPin, Wrench, X } from 'lucide-react';
import { displayCodeFor, useApp } from '@/data/store';
import { serviceOrderStatus } from '@/data/types';
import { formatBR } from '@/lib/dates';
import { formatCity } from '@/lib/format';
import { secondaryButtonClass } from '@/components/formStyles';

type Selected = { type: 'ordem' | 'preventiva'; id: string } | null;

// Sininho da tela Início: o que tem para fazer.
// Mostra as ordens de serviço abertas (só cadastradas, problema relatado)
// e as preventivas que ainda não foram executadas (sem corretiva ligada).
// Ao clicar numa delas aparece "Serviço aberto" com a tabela
// Nome do cliente / Cidade, e o botão para executar.
export default function PendingBell() {
  const {
    maintenances,
    serviceOrders,
    getClient,
    openPendingOrder,
    openPendingPreventive,
  } = useApp();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Selected>(null);

  const pendingPreventives = useMemo(() => {
    const executedIds = new Set(
      maintenances.filter((m) => m.kind === 'corretiva' && m.preventiveId).map((m) => m.preventiveId),
    );
    return maintenances
      .filter((m) => m.kind === 'preventiva' && !executedIds.has(m.id))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [maintenances]);

  const openOrders = useMemo(
    () =>
      serviceOrders
        .filter((o) => serviceOrderStatus(o) === 'aberta')
        .sort((a, b) => a.date.localeCompare(b.date)),
    [serviceOrders],
  );

  const total = pendingPreventives.length + openOrders.length;

  function close() {
    setOpen(false);
    setSelected(null);
  }

  function executeSelected() {
    if (!selected) return;
    const target = selected;
    close();
    if (target.type === 'ordem') openPendingOrder(target.id);
    else openPendingPreventive(target.id);
  }

  const selectedOrder = selected?.type === 'ordem' ? serviceOrders.find((o) => o.id === selected.id) : undefined;
  const selectedPreventive =
    selected?.type === 'preventiva' ? maintenances.find((m) => m.id === selected.id) : undefined;
  const selectedClient = selectedOrder
    ? getClient(selectedOrder.clientId)
    : selectedPreventive
      ? getClient(selectedPreventive.clientId)
      : undefined;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Avisos: ${total} ${total === 1 ? 'serviço' : 'serviços'} para fazer`}
        className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-petrol-card text-slate-100 ring-1 ring-petrol-line hover:bg-petrol-soft"
      >
        <Bell className="h-6 w-6" />
        {total > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-6 min-w-6 items-center justify-center rounded-full bg-red-500 px-1.5 text-xs font-bold text-white ring-2 ring-petrol">
            {total > 99 ? '99+' : total}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Serviços para fazer"
          className="fixed inset-0 z-30 flex items-start justify-center bg-black/80 p-4 pt-16"
          onClick={close}
        >
          <div
            className="max-h-[80vh] w-full max-w-md space-y-5 overflow-y-auto rounded-3xl bg-petrol-card p-5 ring-1 ring-petrol-line"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-lg font-bold text-white">
                {selected ? 'Serviço aberto' : 'O que tem para fazer'}
              </h3>
              <button
                type="button"
                onClick={close}
                aria-label="Fechar"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-300 ring-1 ring-petrol-line"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {selected && selectedClient && (selectedOrder || selectedPreventive) ? (
              <>
                <table className="w-full overflow-hidden rounded-xl text-left text-sm ring-1 ring-petrol-line">
                  <tbody>
                    <tr className="border-b border-petrol-line bg-petrol/60">
                      <th className="px-4 py-3 font-semibold text-slate-400">Nome do cliente</th>
                      <td className="px-4 py-3 font-semibold text-white">{selectedClient.name}</td>
                    </tr>
                    <tr className="bg-petrol/60">
                      <th className="px-4 py-3 font-semibold text-slate-400">Cidade</th>
                      <td className="px-4 py-3 text-slate-200">
                        {formatCity(selectedClient) || 'Cidade não informada'}
                      </td>
                    </tr>
                  </tbody>
                </table>
                <div className="space-y-1 text-sm text-slate-300">
                  <p>
                    {selectedOrder
                      ? `${displayCodeFor(serviceOrders, selectedOrder, 'OS')} · Cadastrada em ${formatBR(selectedOrder.date)}`
                      : `${displayCodeFor(
                          maintenances.filter((m) => m.kind === 'preventiva'),
                          selectedPreventive!,
                          'PR',
                        )} · Preventiva de ${formatBR(selectedPreventive!.date)}`}
                  </p>
                  {selectedOrder && (
                    <p className="whitespace-pre-wrap break-words text-slate-300">{selectedOrder.reportedProblem}</p>
                  )}
                </div>
                <button type="button" onClick={executeSelected} className={`${secondaryButtonClass} w-full`}>
                  <Wrench className="h-4 w-4" />
                  {selectedOrder ? 'Executar ordem de serviço' : 'Executar preventiva'}
                </button>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="w-full text-center text-sm font-semibold text-accent"
                >
                  Voltar para a lista
                </button>
              </>
            ) : total === 0 ? (
              <p className="text-sm text-slate-300">Nada para fazer. Nenhuma ordem aberta e nenhuma preventiva pendente.</p>
            ) : (
              <>
                {openOrders.length > 0 && (
                  <section>
                    <h4 className="mb-2 text-sm font-bold text-white">Ordens de serviço abertas</h4>
                    <ul className="space-y-2">
                      {openOrders.map((order) => {
                        const client = getClient(order.clientId);
                        return (
                          <li key={order.id}>
                            <button
                              type="button"
                              onClick={() => setSelected({ type: 'ordem', id: order.id })}
                              className="flex w-full items-center gap-3 rounded-xl bg-petrol p-4 text-left ring-1 ring-petrol-line hover:bg-petrol-soft"
                            >
                              <span className="min-w-0 flex-1">
                                <span className="block font-semibold text-white">
                                  {displayCodeFor(serviceOrders, order, 'OS')} · {client?.name ?? 'Cliente removido'}
                                </span>
                                <span className="mt-0.5 flex items-center gap-1.5 text-sm text-slate-400">
                                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                                  {client ? formatCity(client) : 'Cidade não informada'} · {formatBR(order.date)}
                                </span>
                              </span>
                              <ChevronRight className="h-5 w-5 shrink-0 text-slate-500" />
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                )}

                {pendingPreventives.length > 0 && (
                  <section>
                    <h4 className="mb-2 text-sm font-bold text-white">Preventivas para executar</h4>
                    <ul className="space-y-2">
                      {pendingPreventives.map((record) => {
                        const client = getClient(record.clientId);
                        return (
                          <li key={record.id}>
                            <button
                              type="button"
                              onClick={() => setSelected({ type: 'preventiva', id: record.id })}
                              className="flex w-full items-center gap-3 rounded-xl bg-petrol p-4 text-left ring-1 ring-petrol-line hover:bg-petrol-soft"
                            >
                              <span className="min-w-0 flex-1">
                                <span className="block font-semibold text-white">
                                  {displayCodeFor(
                                    maintenances.filter((m) => m.kind === 'preventiva'),
                                    record,
                                    'PR',
                                  )}{' '}
                                  · {client?.name ?? 'Cliente removido'}
                                </span>
                                <span className="mt-0.5 flex items-center gap-1.5 text-sm text-slate-400">
                                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                                  {client ? formatCity(client) : 'Cidade não informada'} · {formatBR(record.date)}
                                </span>
                              </span>
                              <ChevronRight className="h-5 w-5 shrink-0 text-slate-500" />
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
