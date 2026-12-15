import { useEffect, useState } from 'react';
import { CalendarClock, ChevronRight, ClipboardList, FileText, Lock, Mail, MapPin, Pencil, Phone, Plus, Trash2, UserRound, Wrench, X } from 'lucide-react';
import { useAuth } from '@/data/auth';
import { displayCodeFor, useApp } from '@/data/store';
import { MAINTENANCE_META, isMaintenanceKind } from '@/data/categories';
import type { Client, Maintenance, MaintenanceKind } from '@/data/types';
import { formatBR, formatInterval } from '@/lib/dates';
import { formatCity } from '@/lib/format';
import { buildReportData } from '@/lib/report';
import { DOCUMENT_INFO } from '@/lib/masks';
import PageHeader from '@/components/PageHeader';
import EmptyState from '@/components/EmptyState';
import MaintenanceForm from '@/components/MaintenanceForm';
import CorretivaForm from '@/components/CorretivaForm';
import CorretivaReport from '@/components/CorretivaReport';
import Section from '@/components/Section';
import ServiceOrderScreen from '@/screens/ServiceOrderScreen';
import { secondaryButtonClass } from '@/components/formStyles';

export default function MaintenanceScreen() {
  const { sub } = useApp();
  if (sub === 'ordem') return <ServiceOrderScreen />;
  return isMaintenanceKind(sub) ? <MaintenanceList kind={sub} /> : <MaintenanceChooser />;
}

// Primeira tela de Manutenção: Preventiva e Ordem de serviço
function MaintenanceChooser() {
  const { maintenances, serviceOrders, goTo, goBack } = useApp();
  const preventivas = maintenances.filter((m) => m.kind === 'preventiva').length;
  const options = [
    { sub: 'preventiva', label: 'Preventiva', icon: MAINTENANCE_META.preventiva.icon, count: preventivas, noun: 'registro' },
    { sub: 'ordem', label: 'Ordem de serviço', icon: FileText, count: serviceOrders.length, noun: 'ordem' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Registro" title="Manutenção" onBack={goBack} />
      <ul className="space-y-3">
        {options.map(({ sub, label, icon: Icon, count, noun }) => (
          <li key={sub}>
            <button
              type="button"
              onClick={() => goTo('manutencao', sub)}
              className="flex w-full items-center gap-4 rounded-2xl bg-petrol-card p-5 text-left ring-1 ring-petrol-line transition-colors duration-200 hover:bg-petrol-soft active:scale-[0.99]"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-petrol text-accent ring-1 ring-petrol-line">
                <Icon className="h-6 w-6" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-white">{label}</span>
                <span className="block text-sm text-slate-400">
                  {count} {count === 1 ? noun : sub === 'ordem' ? 'ordens' : 'registros'}
                </span>
              </span>
              <ChevronRight className="h-5 w-5 shrink-0 text-slate-500" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function MaintenanceList({ kind }: { kind: MaintenanceKind }) {
  const { maintenances, getClient, deleteMaintenance, companyFooter, goTo, goBack, pendingPreventiveId, clearPending } =
    useApp();
  const { isAdmin } = useAuth();
  const meta = MAINTENANCE_META[kind];
  const list = maintenances.filter((m) => m.kind === kind);
  const [showForm, setShowForm] = useState(false);
  const [notice, setNotice] = useState('');
  const [viewing, setViewing] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const detail = detailId ? maintenances.find((m) => m.id === detailId) : undefined;
  // Preventiva: só o administrador cadastra e altera. Corretiva: qualquer um gera.
  const canCreate = kind === 'corretiva' || isAdmin;

  // Vinda do sininho: abrir a corretiva já com essa preventiva escolhida
  useEffect(() => {
    if (kind !== 'corretiva' || !pendingPreventiveId) return;
    const target = maintenances.find((m) => m.id === pendingPreventiveId && m.kind === 'preventiva');
    if (target) {
      setShowForm(true);
      setNotice('');
    }
  }, [kind, pendingPreventiveId, maintenances]);

  async function handleDelete(record: Maintenance) {
    if (!window.confirm('Excluir esta manutenção?')) return;
    const result = await deleteMaintenance(record.id);
    setDetailId(null);
    setEditing(false);
    if (result) {
      setNotice(result);
      return;
    }
    setNotice('Manutenção excluída.');
  }

  if (detail && editing && isAdmin) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow={`Manutenção ${meta.label.toLowerCase()}`}
          title="Alterar cadastro"
          onBack={() => setEditing(false)}
        />
        {detail.kind === 'corretiva' ? (
          <CorretivaForm
            record={detail}
            onPhoto={setViewing}
            onSaved={() => {
              setEditing(false);
              setNotice('Corretiva atualizada.');
              window.scrollTo(0, 0);
            }}
          />
        ) : (
          <MaintenanceForm
            kind={kind}
            record={detail}
            onSaved={() => {
              setEditing(false);
              setNotice('Preventiva atualizada.');
              window.scrollTo(0, 0);
            }}
          />
        )}
        {viewing && <PhotoViewer src={viewing} onClose={() => setViewing(null)} />}
      </div>
    );
  }

  if (detail) {
    const client = getClient(detail.clientId);
    // Corretiva gerada pelo novo fluxo mostra o relatório; as antigas (sem preventiva ligada) usam o cadastro comum
    const isReport = detail.kind === 'corretiva' && Boolean(detail.preventiveId);
    const closeDetail = () => {
      setDetailId(null);
      setNotice('');
    };

    return (
      <div className="space-y-6">
        {isReport ? (
          <>
            <PageHeader eyebrow="Manutenção corretiva" title="Cadastro" onBack={closeDetail} />
            {notice && (
              <p className="rounded-xl bg-green-500/15 px-4 py-3 text-sm text-green-200 ring-1 ring-green-500/40">{notice}</p>
            )}
            <CorretivaReport
              data={buildReportData(
                detail,
                client,
                maintenances.find((m) => m.id === detail.preventiveId),
                companyFooter,
              )}
              onPhoto={setViewing}
            />
            <DetailActions
              locked={!isAdmin}
              onEdit={isAdmin ? () => setEditing(true) : undefined}
              onDelete={isAdmin ? () => void handleDelete(detail) : undefined}
              deleteLabel="Excluir corretiva"
              lockedText=""
            />
          </>
        ) : (
          <>
            <MaintenanceDetail
              notice={notice}
              record={detail}
              kind={kind}
              client={client}
              onBack={closeDetail}
              onPhoto={setViewing}
            />
            <DetailActions
              locked={!isAdmin}
              onEdit={isAdmin && detail.kind === 'preventiva' ? () => setEditing(true) : undefined}
              onDelete={isAdmin ? () => void handleDelete(detail) : undefined}
              deleteLabel="Excluir manutenção"
              lockedText={
                kind === 'preventiva'
                  ? 'Somente leitura. Só o administrador pode alterar a preventiva.'
                  : ''
              }
            />
          </>
        )}
        {viewing && <PhotoViewer src={viewing} onClose={() => setViewing(null)} />}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Manutenção"
        title={meta.label}
        onBack={goBack}
        action={
          kind === 'corretiva' ? (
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
          ) : undefined
        }
      />

      {/* Preventiva: abrir uma nova ou ir para a corretiva */}
      {kind === 'preventiva' && (
        <div className={`grid gap-3 ${isAdmin ? 'grid-cols-2' : 'grid-cols-1'}`}>
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setShowForm((v) => !v);
                setNotice('');
              }}
              className={`${secondaryButtonClass} min-h-14 flex-col gap-1 py-3`}
            >
              {showForm ? <X className="h-5 w-5 text-accent" /> : <Plus className="h-5 w-5 text-accent" />}
              {showForm ? 'Fechar' : 'Nova preventiva'}
            </button>
          )}
          <button
            type="button"
            onClick={() => goTo('manutencao', 'corretiva')}
            className={`${secondaryButtonClass} min-h-14 flex-col gap-1 py-3`}
          >
            <Wrench className="h-5 w-5 text-accent" />
            Corretiva
          </button>
        </div>
      )}

      {!canCreate && (
        <p className="flex items-start gap-2 rounded-xl bg-petrol-card px-4 py-3 text-sm text-slate-300 ring-1 ring-petrol-line">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
          Somente leitura. Só o administrador cadastra e altera a manutenção preventiva. Use o botão Corretiva para gerar a corretiva.
        </p>
      )}

      {showForm && canCreate && kind === 'preventiva' && (
        <MaintenanceForm
          kind={kind}
          onSaved={() => {
            setShowForm(false);
            setNotice('Preventiva registrada.');
            window.scrollTo(0, 0);
          }}
        />
      )}

      {showForm && kind === 'corretiva' && (
        <CorretivaForm
          initialPreventiveId={pendingPreventiveId ?? undefined}
          onPhoto={setViewing}
          onSaved={(id) => {
            // GERAR: salvou, agora mostra o resultado completo (com imprimir e exportar)
            setShowForm(false);
            setNotice('Corretiva gerada e salva. O serviço foi finalizado.');
            setDetailId(id);
            clearPending();
            window.scrollTo(0, 0);
          }}
        />
      )}

      {notice && (
        <p className="rounded-xl bg-green-500/15 px-4 py-3 text-sm text-green-200 ring-1 ring-green-500/40">{notice}</p>
      )}

      {list.length === 0 ? (
        <EmptyState icon={ClipboardList} text={`Nenhuma manutenção ${meta.label.toLowerCase()} registrada ainda.`} />
      ) : (
        <ul className="space-y-3">
          {list.map((record) => {
            const client = getClient(record.clientId);
            const city = client ? formatCity(client) : '';
            const interval = formatInterval(record.date, record.nextDate);
            return (
              <li key={record.id} className="rounded-2xl bg-petrol-card p-5 ring-1 ring-petrol-line">
                <button
                  type="button"
                  onClick={() => setDetailId(record.id)}
                  aria-label={`Abrir cadastro da manutenção de ${client?.name ?? 'cliente removido'}`}
                  className="block w-full text-left"
                >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold leading-snug text-white">
                      {record.kind === 'preventiva' && displayCodeFor(maintenances.filter((m) => m.kind === 'preventiva'), record, 'PR')
                        ? `${displayCodeFor(maintenances.filter((m) => m.kind === 'preventiva'), record, 'PR')} · `
                        : ''}
                      {client?.name ?? 'Cliente removido'}
                    </p>
                    {city && (
                      <p className="mt-0.5 flex items-center gap-1.5 text-sm text-slate-400">
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                        {city}
                      </p>
                    )}
                  </div>
                  <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${meta.pill}`}>
                    {formatBR(record.date)}
                    {record.time ? ` · ${record.time}` : ''}
                  </span>
                </div>

                {record.service && (
                  <p className="mt-3 line-clamp-2 whitespace-pre-wrap break-words text-sm text-slate-300">{record.service}</p>
                )}

                {record.items.length > 0 && (
                  <ul className="mt-3 space-y-1 text-sm text-slate-300">
                    {record.items.map((item) => (
                      <li key={item.productId} className="truncate">
                        {item.productName || 'Produto removido'}
                      </li>
                    ))}
                  </ul>
                )}
                <p className="mt-3 flex items-center gap-1 text-xs font-semibold text-accent">
                  Ver cadastro completo
                  <ChevronRight className="h-3.5 w-3.5" />
                </p>
                </button>

                {record.photos.length > 0 && (
                  <ul className="mt-3 grid grid-cols-4 gap-2">
                    {record.photos.map((src, index) => (
                      <li key={index}>
                        <button
                          type="button"
                          onClick={() => setViewing(src)}
                          aria-label={`Ampliar foto ${index + 1}`}
                          className="block aspect-square w-full overflow-hidden rounded-lg ring-1 ring-petrol-line"
                        >
                          <img src={src} alt={`Foto ${index + 1}`} className="h-full w-full object-cover" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="mt-4 flex items-center justify-between gap-3 border-t border-petrol-line pt-3">
                  {record.kind === 'corretiva' && record.preventiveId ? (
                    <span />
                  ) : (
                    <p className="flex min-w-0 items-center gap-2 text-xs text-slate-300">
                      <CalendarClock className="h-4 w-4 shrink-0 text-slate-400" />
                      {record.nextDate
                        ? `Próxima: ${formatBR(record.nextDate)}${interval ? ` (${interval})` : ''}`
                        : 'Sem próxima data'}
                    </p>
                  )}
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => void handleDelete(record)}
                      aria-label="Excluir manutenção"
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

interface DetailProps {
  record: Maintenance;
  kind: MaintenanceKind;
  client: Client | undefined;
  onBack: () => void;
  onPhoto: (src: string) => void;
  notice?: string;
}

function MaintenanceDetail({ record, kind, client, onBack, onPhoto, notice }: DetailProps) {
  const meta = MAINTENANCE_META[kind];
  const interval = formatInterval(record.date, record.nextDate);
  const address = client ? [client.address, client.number, client.district].filter(Boolean).join(', ') : '';
  const city = client ? formatCity(client) : '';

  return (
    <>
      <PageHeader eyebrow={`Manutenção ${meta.label.toLowerCase()}`} title="Cadastro" onBack={onBack} />

      {notice && (
        <p className="rounded-xl bg-green-500/15 px-4 py-3 text-sm text-green-200 ring-1 ring-green-500/40">{notice}</p>
      )}

      <Section title="Data">
        <p className="text-base font-semibold text-white">{formatBR(record.date)}</p>
      </Section>

      <Section title="Cliente">
        {client ? (
          <>
            <p className="text-base font-semibold text-white">{client.name}</p>
            {client.document && (
              <p className="text-slate-300">
                {DOCUMENT_INFO[client.documentType].label}: {client.document}
              </p>
            )}
            {client.contact && (
              <p className="flex items-center gap-2">
                <UserRound className="h-4 w-4 shrink-0 text-slate-400" />
                {client.contact}
              </p>
            )}
            {client.phone && (
              <p className="flex items-center gap-2">
                <Phone className="h-4 w-4 shrink-0 text-slate-400" />
                {client.phone}
              </p>
            )}
            {client.email && (
              <p className="flex items-center gap-2 break-all">
                <Mail className="h-4 w-4 shrink-0 text-slate-400" />
                {client.email}
              </p>
            )}
            {(address || city) && (
              <p className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <span>
                  {address && <span className="block">{address}</span>}
                  {city && (
                    <span className="block">
                      {city}
                      {client.cep ? ` · CEP ${client.cep}` : ''}
                    </span>
                  )}
                </span>
              </p>
            )}
          </>
        ) : (
          <p>Cliente removido</p>
        )}
      </Section>

      <Section title="Produtos usados">
        {record.items.length === 0 ? (
          <p className="text-slate-400">Nenhum produto nesta manutenção.</p>
        ) : (
          <ul className="space-y-1.5">
            {record.items.map((item, index) => (
              <li key={`${item.productId}-${index}`}>{item.productName || 'Produto removido'}</li>
            ))}
          </ul>
        )}
      </Section>

      {record.createdByName && (
        <Section title="Registrado por">
          <p className="text-base font-semibold text-white">{record.createdByName}</p>
        </Section>
      )}

      <Section title="Próxima data">
        {record.nextDate ? (
          <p className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 shrink-0 text-slate-400" />
            <span className="font-semibold text-white">{formatBR(record.nextDate)}</span>
            {interval && <span className="text-slate-400">({interval})</span>}
          </p>
        ) : (
          <p className="text-slate-400">Sem próxima data.</p>
        )}
      </Section>

      {record.photos.length > 0 && (
        <Section title={`Fotos (${record.photos.length})`}>
          <ul className="grid grid-cols-2 gap-3">
            {record.photos.map((src, index) => (
              <li key={index}>
                <button
                  type="button"
                  onClick={() => onPhoto(src)}
                  aria-label={`Ampliar foto ${index + 1}`}
                  className="block aspect-square w-full overflow-hidden rounded-xl ring-1 ring-petrol-line"
                >
                  <img src={src} alt={`Foto ${index + 1}`} className="h-full w-full object-cover" />
                </button>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  );
}

// Rodapé do cadastro: o administrador altera/exclui; os demais só veem o aviso de bloqueio
function DetailActions({
  locked,
  onEdit,
  onDelete,
  deleteLabel,
  lockedText,
}: {
  locked: boolean;
  onEdit?: () => void;
  onDelete?: () => void;
  deleteLabel: string;
  lockedText: string;
}) {
  return (
    <div className="space-y-3">
      {locked && lockedText && (
        <p className="flex items-start gap-2 rounded-xl bg-petrol-card px-4 py-3 text-sm text-slate-300 ring-1 ring-petrol-line">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
          {lockedText}
        </p>
      )}
      {onEdit && (
        <button type="button" onClick={onEdit} className={`${secondaryButtonClass} w-full`}>
          <Pencil className="h-4 w-4" />
          Alterar cadastro
        </button>
      )}
      {onDelete && (
        <button type="button" onClick={onDelete} className={`${secondaryButtonClass} w-full text-red-300`}>
          <Trash2 className="h-4 w-4" />
          {deleteLabel}
        </button>
      )}
    </div>
  );
}
