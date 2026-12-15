import { useState } from 'react';
import { BellRing, CalendarCheck, ChevronLeft, ChevronRight, MapPin, Package, Users, Wrench } from 'lucide-react';
import { useApp } from '@/data/store';
import { MAINTENANCE_META, PRODUCT_CATEGORIES, PRODUCT_META } from '@/data/categories';
import { displayCodeFor } from '@/data/store';
import { serviceOrderStatus } from '@/data/types';
import { dayAndMonth, formatBR, formatInterval, monthInfo, monthKey } from '@/lib/dates';
import { formatCity } from '@/lib/format';
import EmptyState from '@/components/EmptyState';
import PendingBell from '@/components/PendingBell';

const tileClass =
  'flex flex-col items-center gap-2 rounded-xl bg-petrol px-2 py-4 text-center text-xs font-semibold text-slate-100 ring-1 ring-petrol-line transition-colors duration-200 hover:bg-petrol-soft active:scale-[0.98]';

export default function HomeScreen() {
  const { clients, products, maintenances, serviceOrders, getClient, goTo } = useApp();
  const maintenanceTotal = maintenances.length + serviceOrders.length;
  const [offset, setOffset] = useState(0);

  const month = monthInfo(offset);
  const reminders = maintenances
    .filter((m) => m.nextDate && monthKey(m.nextDate) === month.key)
    .sort((a, b) => a.nextDate.localeCompare(b.nextDate));

  // Ordens de serviço abertas: só para ver na tela principal.
  // Para executar, vai pelo sininho. Mostra somente nome, cidade e a data
  // em que o problema foi relatado.
  const openOrders = serviceOrders
    .filter((o) => serviceOrderStatus(o) === 'aberta')
    .sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className="space-y-8">
      <section className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-slate-400">Bem-vindo de volta</p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-white">Início</h2>
        </div>
        <PendingBell />
      </section>

      <section className="space-y-3">
        <button
          type="button"
          onClick={() => goTo('clientes')}
          className="flex w-full items-center gap-4 rounded-2xl bg-petrol-card p-5 text-left ring-1 ring-petrol-line transition-colors duration-200 hover:bg-petrol-soft active:scale-[0.99]"
        >
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-petrol text-accent ring-1 ring-petrol-line">
            <Users className="h-6 w-6" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-white">Clientes</span>
            <span className="block text-sm text-slate-400">
              {clients.length} {clients.length === 1 ? 'cadastrado' : 'cadastrados'}
            </span>
          </span>
          <ChevronRight className="h-5 w-5 shrink-0 text-slate-500" />
        </button>

        <div className="rounded-2xl bg-petrol-card p-5 ring-1 ring-petrol-line">
          <div className="flex items-center gap-3">
            <Package className="h-5 w-5 text-accent" />
            <h3 className="font-semibold text-white">Produtos</h3>
            <span className="ml-auto text-xs text-slate-400">{products.length} no total</span>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            {PRODUCT_CATEGORIES.map((id) => {
              const Icon = PRODUCT_META[id].icon;
              return (
                <button key={id} type="button" onClick={() => goTo('produtos', id)} className={tileClass}>
                  <Icon className="h-6 w-6 text-accent" />
                  {PRODUCT_META[id].label}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={() => goTo('manutencao')}
          className="flex w-full items-center gap-4 rounded-2xl bg-petrol-card p-5 text-left ring-1 ring-petrol-line transition-colors duration-200 hover:bg-petrol-soft active:scale-[0.99]"
        >
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-petrol text-accent ring-1 ring-petrol-line">
            <Wrench className="h-6 w-6" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-white">Manutenção</span>
            <span className="block text-sm text-slate-400">
              {maintenanceTotal} {maintenanceTotal === 1 ? 'registro' : 'registros'}
            </span>
          </span>
          <ChevronRight className="h-5 w-5 shrink-0 text-slate-500" />
        </button>
      </section>

      <section>
        <div className="mb-4 flex items-center gap-2">
          <BellRing className="h-5 w-5 text-accent" />
          <h3 className="text-lg font-semibold text-white">Lembretes do mês</h3>
        </div>

        <div className="mb-4 flex items-center justify-between rounded-2xl bg-petrol-card p-2 ring-1 ring-petrol-line">
          <button
            type="button"
            onClick={() => setOffset((o) => o - 1)}
            aria-label="Mês anterior"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-300 hover:bg-petrol-soft"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div className="text-center">
            <p className="font-semibold text-white">{month.label}</p>
            <p className="text-xs text-slate-400">
              {reminders.length} {reminders.length === 1 ? 'item para fazer' : 'itens para fazer'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOffset((o) => o + 1)}
            aria-label="Próximo mês"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-300 hover:bg-petrol-soft"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
        {offset !== 0 && (
          <button
            type="button"
            onClick={() => setOffset(0)}
            className="mb-4 w-full text-center text-sm font-semibold text-accent"
          >
            Voltar para o mês atual
          </button>
        )}

        {reminders.length === 0 ? (
          <EmptyState
            icon={CalendarCheck}
            text="Nenhuma manutenção prevista para este mês. As próximas datas cadastradas aparecem aqui."
          />
        ) : (
          <ul className="space-y-3">
            {reminders.map((m) => {
              const client = getClient(m.clientId);
              const city = client ? formatCity(client) : '';
              const { day, month: shortMonth } = dayAndMonth(m.nextDate);
              const interval = formatInterval(m.date, m.nextDate);
              const meta = MAINTENANCE_META[m.kind];
              return (
                <li key={m.id} className="flex items-start gap-4 rounded-2xl bg-petrol-card p-4 ring-1 ring-petrol-line">
                  <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-petrol ring-1 ring-petrol-line">
                    <span className="text-lg font-bold leading-none text-white">{day}</span>
                    <span className="mt-1 text-xs font-semibold text-accent">{shortMonth}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold leading-snug text-white">{client?.name ?? 'Cliente removido'}</p>
                      <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${meta.pill}`}>
                        {meta.label}
                      </span>
                    </div>
                    {city && (
                      <p className="mt-0.5 flex items-center gap-1.5 text-sm text-slate-400">
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                        {city}
                      </p>
                    )}
                    {m.items.length > 0 && (
                      <p className="mt-2 text-xs text-slate-300">{m.items.map((i) => i.productName).join(', ')}</p>
                    )}
                    <p className="mt-2 text-xs text-slate-500">
                      Última manutenção em {formatBR(m.date)}
                      {interval ? `, ciclo de ${interval}` : ''}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <div className="mt-6">
          <h4 className="mb-3 text-base font-semibold text-white">Ordens de serviço abertas</h4>
          {openOrders.length === 0 ? (
            <p className="text-sm text-slate-400">Nenhuma ordem de serviço aberta.</p>
          ) : (
            <ul className="space-y-3">
              {openOrders.map((order) => {
                const client = getClient(order.clientId);
                const city = client ? formatCity(client) : '';
                return (
                  <li
                    key={order.id}
                    className="flex items-start gap-4 rounded-2xl bg-petrol-card p-4 ring-1 ring-petrol-line"
                  >
                    <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-petrol ring-1 ring-petrol-line">
                      <span className="text-sm font-bold leading-none text-white">
                        {displayCodeFor(serviceOrders, order, 'OS')}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold leading-snug text-white">{client?.name ?? 'Cliente removido'}</p>
                      {city && (
                        <p className="mt-0.5 flex items-center gap-1.5 text-sm text-slate-400">
                          <MapPin className="h-3.5 w-3.5 shrink-0" />
                          {city}
                        </p>
                      )}
                      <p className="mt-2 text-xs text-slate-500">Problema relatado em {formatBR(order.date)}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="mt-3 text-xs text-slate-400">
            Para executar uma ordem, toque no sininho no topo da tela.
          </p>
        </div>
      </section>
    </div>
  );
}
