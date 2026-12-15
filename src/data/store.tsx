import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { toProfile, useAuth } from '@/data/auth';
import { friendlyError, supabase } from '@/lib/supabase';
import { displayCode, nextCode, sortByDateAsc } from '@/lib/codes';
import type {
  Client,
  ClientInput,
  CompanyFooter,
  Maintenance,
  NewCorretivaInput,
  NewMaintenanceInput,
  ExecuteServiceOrderInput,
  NewServiceOrderInput,
  ServiceOrder,
  Product,
  ProductInput,
  Profile,
} from '@/data/types';

export type TabId = 'inicio' | 'clientes' | 'produtos' | 'manutencao' | 'equipe';

interface Place {
  tab: TabId;
  sub: string | null;
}

interface AppState {
  clients: Client[];
  products: Product[];
  maintenances: Maintenance[];
  serviceOrders: ServiceOrder[];
  companyFooter: CompanyFooter; // nome fantasia e endereço do administrador
  team: Profile[]; // administrador e vendedores da empresa
  inviteCode: string | null; // só o administrador recebe
  loading: boolean;
  loadError: string; // vazio = tudo certo
  getClient: (clientId: string) => Client | undefined;

  // Todas as ações devolvem a mensagem de erro, ou null se deu certo
  addClient: (input: ClientInput) => Promise<string | null>;
  updateClient: (id: string, input: ClientInput) => Promise<string | null>;
  deleteClient: (id: string) => Promise<string | null>;

  addProduct: (input: ProductInput) => Promise<string | null>;
  updateProduct: (id: string, input: ProductInput) => Promise<string | null>;
  deleteProduct: (id: string) => Promise<string | null>;

  addMaintenance: (input: NewMaintenanceInput) => Promise<string | null>; // preventiva (só admin)
  updateMaintenance: (id: string, input: NewMaintenanceInput) => Promise<string | null>; // preventiva (só admin)
  addCorretiva: (input: NewCorretivaInput) => Promise<{ id: string | null; error: string | null }>; // qualquer usuário
  updateCorretiva: (id: string, input: { service: string; photos: string[] }) => Promise<string | null>; // só admin
  deleteMaintenance: (id: string) => Promise<string | null>;

  addServiceOrder: (input: NewServiceOrderInput) => Promise<{ id: string | null; error: string | null }>; // qualquer usuário
  updateServiceOrder: (id: string, input: ExecuteServiceOrderInput) => Promise<string | null>; // executar uma ordem aberta: preencher o serviço
  deleteServiceOrder: (id: string) => Promise<string | null>; // só admin

  // Serviço pendente vindo do sininho: qual ordem / preventiva abrir para executar
  pendingOrderId: string | null;
  pendingPreventiveId: string | null;
  openPendingOrder: (id: string) => void;
  openPendingPreventive: (id: string) => void;
  clearPending: () => void;

  deleteVendor: (id: string) => Promise<string | null>;
  reload: () => Promise<void>; // busca tudo de novo no banco
  regenerateInviteCode: () => Promise<string | null>;

  tab: TabId;
  sub: string | null; // categoria de produto, 'preventiva', 'corretiva' ou 'ordem'
  goTo: (tab: TabId, sub?: string) => void;
  goBack: () => void; // volta para a tela de onde o usuário veio (ou Início)
}

// ---------- Conversão entre o banco (snake_case) e o app (camelCase) ----------

const orNull = (value: string) => (value ? value : null);

function toClient(row: Record<string, unknown>): Client {
  return {
    id: row.id as string,
    code: (row.code as string) ?? '',
    name: row.name as string,
    documentType: (row.document_type as Client['documentType']) ?? 'cpf',
    document: (row.document as string) ?? '',
    registeredAt: (row.registered_at as string) ?? '',
    contact: (row.contact as string) ?? '',
    phone: (row.phone as string) ?? '',
    email: (row.email as string) ?? '',
    cep: (row.cep as string) ?? '',
    address: (row.address as string) ?? '',
    number: (row.number as string) ?? '',
    district: (row.district as string) ?? '',
    city: (row.city as string) ?? '',
    state: (row.state as string) ?? '',
    notes: (row.notes as string) ?? '',
  };
}

const clientRow = (input: ClientInput) => ({
  name: input.name,
  document_type: input.documentType,
  document: input.document,
  registered_at: orNull(input.registeredAt),
  contact: input.contact,
  phone: input.phone,
  email: input.email,
  cep: input.cep,
  address: input.address,
  number: input.number,
  district: input.district,
  city: input.city,
  state: input.state,
  notes: input.notes,
});

function toProduct(row: Record<string, unknown>): Product {
  return {
    id: row.id as string,
    category: row.category as Product['category'],
    name: row.name as string,
    description: (row.description as string) ?? '',
    notes: (row.notes as string) ?? '',
    image: (row.image as string) ?? '',
    registeredAt: (row.registered_at as string) ?? '',
  };
}

const productRow = (input: ProductInput) => ({
  category: input.category,
  name: input.name,
  description: input.description,
  notes: input.notes,
  image: input.image,
  registered_at: orNull(input.registeredAt),
});

function toMaintenance(row: Record<string, unknown>): Maintenance {
  const items = Array.isArray(row.maintenance_items) ? (row.maintenance_items as Record<string, unknown>[]) : [];
  return {
    id: row.id as string,
    code: (row.code as string) ?? '',
    kind: row.kind as Maintenance['kind'],
    date: row.date as string,
    time: (row.service_time as string) ?? '',
    clientId: row.client_id as string,
    preventiveId: (row.preventive_id as string) ?? '',
    service: (row.service as string) ?? '',
    nextDate: (row.next_date as string) ?? '',
    photos: Array.isArray(row.photos) ? (row.photos as string[]) : [],
    createdByName: (row.created_by_name as string) ?? '',
    items: items.map((item) => ({
      productId: (item.product_id as string) ?? '',
      productName: (item.product_name as string) ?? '',
    })),
  };
}

function toServiceOrder(row: Record<string, unknown>): ServiceOrder {
  return {
    id: row.id as string,
    code: (row.code as string) ?? '',
    clientId: row.client_id as string,
    date: row.date as string,
    time: (row.order_time as string) ?? '',
    reportedProblem: (row.reported_problem as string) ?? '',
    service: (row.service as string) ?? '',
    photos: Array.isArray(row.photos) ? (row.photos as string[]) : [],
    footerName: (row.footer_name as string) ?? '',
    footerAddress: (row.footer_address as string) ?? '',
    createdByName: (row.created_by_name as string) ?? '',
  };
}

const EMPTY_FOOTER: CompanyFooter = { name: '', address: '', phone: '' };

// Código que aparece na tela para um item (guardado ou calculado pela ordem de cadastro)
export function displayCodeFor<T extends { id: string; code?: string; date?: string; registeredAt?: string }>(
  items: T[],
  item: T,
  prefix: string,
): string {
  const ordered = sortByDateAsc(items);
  return displayCode(item.code, ordered, item.id, prefix);
}

// Próximo código livre, contando os guardados e os calculados (para não repetir)
export function nextCodeFor<T extends { id: string; code?: string; date?: string; registeredAt?: string }>(
  items: T[],
  prefix: string,
): string {
  const ordered = sortByDateAsc(items);
  const effective = ordered.map((i) => displayCode(i.code, ordered, i.id, prefix));
  return nextCode(effective, prefix);
}

const mentionsCodeColumn = (message: string) => /code/i.test(message);

const AppContext = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const { isAdmin, profile } = useAuth();
  const profileName = profile?.fullName ?? '';
  const [clients, setClients] = useState<Client[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [maintenances, setMaintenances] = useState<Maintenance[]>([]);
  const [serviceOrders, setServiceOrders] = useState<ServiceOrder[]>([]);
  const [companyFooter, setCompanyFooter] = useState<CompanyFooter>(EMPTY_FOOTER);
  const [team, setTeam] = useState<Profile[]>([]);
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [tab, setTab] = useState<TabId>('inicio');
  const [sub, setSub] = useState<string | null>(null);
  const [pendingOrderId, setPendingOrderId] = useState<string | null>(null);
  const [pendingPreventiveId, setPendingPreventiveId] = useState<string | null>(null);
  const [history, setHistory] = useState<Place[]>([]);

  // Busca tudo no Supabase. Roda ao abrir, a cada mudança feita por qualquer usuário
  // e quando o app volta a ficar visível.
  const refresh = useCallback(async () => {
    const [c, p, m, t, so, footer] = await Promise.all([
      supabase.from('clients').select('*').order('created_at', { ascending: false }),
      supabase.from('products').select('*').order('created_at', { ascending: false }),
      supabase
        .from('maintenances')
        .select('*, maintenance_items(*)')
        .order('date', { ascending: false })
        .order('created_at', { ascending: false }),
      supabase.from('profiles').select('*').order('full_name', { ascending: true }),
      supabase.from('service_orders').select('*').order('date', { ascending: false }).order('created_at', { ascending: false }),
      supabase.rpc('company_footer'),
    ]);

    const failed = c.error ?? p.error ?? m.error ?? t.error;
    if (failed) {
      setLoadError(friendlyError(failed));
      setLoading(false);
      return;
    }
    setLoadError('');
    setClients((c.data ?? []).map(toClient));
    setProducts((p.data ?? []).map(toProduct));
    setMaintenances((m.data ?? []).map(toMaintenance));
    // ordens de serviço e rodapé não derrubam o app se o SQL novo ainda não foi rodado
    setServiceOrders(so.error ? [] : (so.data ?? []).map(toServiceOrder));
    const f = footer.error ? null : (footer.data as Partial<CompanyFooter> | null);
    setCompanyFooter({ name: f?.name ?? '', address: f?.address ?? '', phone: f?.phone ?? '' });
    setTeam((t.data ?? []).map((row) => toProfile(row as Parameters<typeof toProfile>[0])));
    setLoading(false);
  }, []);

  const refreshInvite = useCallback(async () => {
    if (!isAdmin) {
      setInviteCode(null);
      return;
    }
    const { data } = await supabase.from('companies').select('invite_code').maybeSingle();
    setInviteCode((data?.invite_code as string | undefined) ?? null);
  }, [isAdmin]);

  const refreshTimer = useRef<number | null>(null);
  const scheduleRefresh = useCallback(() => {
    if (refreshTimer.current) window.clearTimeout(refreshTimer.current);
    refreshTimer.current = window.setTimeout(() => {
      void refresh();
    }, 300);
  }, [refresh]);

  useEffect(() => {
    void refresh();
    void refreshInvite();

    const channel = supabase
      .channel('reparomaster-dados')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'clients' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'maintenances' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'service_orders' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, scheduleRefresh)
      .subscribe();

    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      if (refreshTimer.current) window.clearTimeout(refreshTimer.current);
      void supabase.removeChannel(channel);
    };
  }, [refresh, refreshInvite, scheduleRefresh]);

  const getClient = (clientId: string) => clients.find((c) => c.id === clientId);

  // Executa uma ação no banco e atualiza as listas
  async function run(action: () => PromiseLike<{ error: { message?: string; code?: string } | null }>): Promise<string | null> {
    try {
      const { error } = await action();
      if (error) return friendlyError(error);
      await refresh();
      return null;
    } catch (e) {
      return friendlyError(e as Error);
    }
  }

  // ---------- Clientes ----------
  // O número CL é automático. Se o banco ainda não tem a coluna (migração v2
  // não rodada), tenta sem o código e o número aparece calculado na tela.
  const addClient = async (input: ClientInput): Promise<string | null> => {
    const code = nextCodeFor(clients, 'CL');
    const withCode = await run(() => supabase.from('clients').insert({ ...clientRow(input), code }));
    if (!withCode) return null;
    if (mentionsCodeColumn(withCode)) {
      return run(() => supabase.from('clients').insert(clientRow(input)));
    }
    return withCode;
  };

  const updateClient = (id: string, input: ClientInput) =>
    run(() => supabase.from('clients').update(clientRow(input)).eq('id', id));

  const deleteClient = async (id: string): Promise<string | null> => {
    if (maintenances.some((m) => m.clientId === id) || serviceOrders.some((o) => o.clientId === id)) {
      return 'Este cliente tem manutenções ou ordens de serviço registradas e não pode ser excluído.';
    }
    try {
      const { data, error } = await supabase.from('clients').delete().eq('id', id).select('id');
      if (error) return friendlyError(error);
      if (!data || data.length === 0) return 'Somente o administrador pode excluir.';
      await refresh();
      return null;
    } catch (e) {
      return friendlyError(e as Error);
    }
  };

  // ---------- Produtos ----------
  const addProduct = (input: ProductInput) => run(() => supabase.from('products').insert(productRow(input)));

  const updateProduct = (id: string, input: ProductInput) =>
    run(() => supabase.from('products').update(productRow(input)).eq('id', id));

  const deleteProduct = async (id: string): Promise<string | null> => {
    try {
      const { data, error } = await supabase.from('products').delete().eq('id', id).select('id');
      if (error) return friendlyError(error);
      if (!data || data.length === 0) return 'Somente o administrador pode excluir.';
      await refresh();
      return null;
    } catch (e) {
      return friendlyError(e as Error);
    }
  };

  // ---------- Manutenções ----------
  // A preventiva ganha o número PR automático. A criação continua pela função
  // do banco; depois, o número é gravado pela função set_maintenance_code
  // (migração v2). Se ela ainda não existir, o número aparece calculado na tela.
  const addMaintenance = async (input: NewMaintenanceInput): Promise<string | null> => {
    try {
      const { data, error } = await supabase.rpc('create_preventiva', {
        p_date: input.date,
        p_client_id: input.clientId,
        p_next_date: orNull(input.nextDate),
        p_photos: input.photos,
        p_items: input.items.map((item) => ({ product_id: item.productId })),
      });
      if (error) return friendlyError(error);
      const id = data as string | null;
      if (id && input.kind === 'preventiva') {
        const code = nextCodeFor(
          maintenances.filter((m) => m.kind === 'preventiva'),
          'PR',
        );
        // Não derruba o cadastro se a função ainda não existir no banco
        await supabase.rpc('set_maintenance_code', { p_id: id, p_code: code });
      }
      await refresh();
      return null;
    } catch (e) {
      return friendlyError(e as Error);
    }
  };

  const updateMaintenance = (id: string, input: NewMaintenanceInput) =>
    run(() =>
      supabase.rpc('edit_preventiva', {
        p_id: id,
        p_date: input.date,
        p_client_id: input.clientId,
        p_next_date: orNull(input.nextDate),
        p_photos: input.photos,
        p_items: input.items.map((item) => ({ product_id: item.productId })),
      }),
    );

  // Devolve o id da corretiva criada para a tela poder mostrar o resultado
  const addCorretiva = async (input: NewCorretivaInput): Promise<{ id: string | null; error: string | null }> => {
    try {
      const { data, error } = await supabase.rpc('create_corretiva', {
        p_preventive_id: input.preventiveId,
        p_service: input.service,
        p_photos: input.photos,
      });
      if (error) return { id: null, error: friendlyError(error) };
      await refresh();
      return { id: data as string, error: null };
    } catch (e) {
      return { id: null, error: friendlyError(e as Error) };
    }
  };

  const updateCorretiva = (id: string, input: { service: string; photos: string[] }) =>
    run(() => supabase.rpc('update_corretiva', { p_id: id, p_service: input.service, p_photos: input.photos }));

  const deleteMaintenance = (id: string) => run(() => supabase.rpc('delete_maintenance', { p_id: id }));

  // ---------- Ordens de serviço ----------
  // O nome fantasia e o endereço do administrador são guardados junto com a ordem (rodapé)
  // O número OS é automático. Se o banco ainda não tem a coluna (migração v2
  // não rodada), tenta sem o código e o número aparece calculado na tela.
  const addServiceOrder = async (input: NewServiceOrderInput): Promise<{ id: string | null; error: string | null }> => {
    try {
      const footerResult = await supabase.rpc('company_footer');
      const f = footerResult.error ? null : (footerResult.data as Partial<CompanyFooter> | null);
      const code = nextCodeFor(serviceOrders, 'OS');
      const row = {
        client_id: input.clientId,
        date: input.date,
        order_time: input.time,
        reported_problem: input.reportedProblem,
        service: input.service,
        photos: input.photos,
        footer_name: f?.name ?? companyFooter.name,
        footer_address: f?.address ?? companyFooter.address,
        created_by_name: profileName,
      };
      let { data, error } = await supabase.from('service_orders').insert({ ...row, code }).select('id').single();
      if (error && mentionsCodeColumn(friendlyError(error))) {
        ({ data, error } = await supabase.from('service_orders').insert(row).select('id').single());
      }
      if (error || !data) return { id: null, error: friendlyError(error) };
      await refresh();
      return { id: data.id as string, error: null };
    } catch (e) {
      return { id: null, error: friendlyError(e as Error) };
    }
  };

  // Executar uma ordem aberta: preenche o serviço executado (e as fotos).
  // Tenta primeiro a função do banco (migração v2); se ela ainda não existir,
  // tenta a atualização direta na tabela.
  const updateServiceOrder = async (id: string, input: ExecuteServiceOrderInput): Promise<string | null> => {
    try {
      const { error } = await supabase.rpc('execute_service_order', {
        p_id: id,
        p_service: input.service,
        p_photos: input.photos,
      });
      if (!error) {
        await refresh();
        return null;
      }
      const direct = await supabase
        .from('service_orders')
        .update({ service: input.service, photos: input.photos })
        .eq('id', id);
      if (direct.error) return friendlyError(error);
      await refresh();
      return null;
    } catch (e) {
      return friendlyError(e as Error);
    }
  };

  const deleteServiceOrder = async (id: string): Promise<string | null> => {
    try {
      const { data, error } = await supabase.from('service_orders').delete().eq('id', id).select('id');
      if (error) return friendlyError(error);
      if (!data || data.length === 0) return 'Somente o administrador pode excluir.';
      await refresh();
      return null;
    } catch (e) {
      return friendlyError(e as Error);
    }
  };

  // ---------- Equipe ----------
  const deleteVendor = (id: string) => run(() => supabase.rpc('delete_vendor', { p_id: id }));

  const regenerateInviteCode = async (): Promise<string | null> => {
    try {
      const { data, error } = await supabase.rpc('regenerate_invite_code');
      if (error) return friendlyError(error);
      setInviteCode(data as string);
      return null;
    } catch (e) {
      return friendlyError(e as Error);
    }
  };

  // ---------- Navegação ----------
  const goTo = (nextTab: TabId, nextSub?: string) => {
    const target = nextSub ?? null;
    if (nextTab !== tab || target !== sub) {
      setHistory((prev) => [...prev, { tab, sub }].slice(-30));
      setTab(nextTab);
      setSub(target);
    }
    setPendingOrderId(null);
    setPendingPreventiveId(null);
    window.scrollTo(0, 0);
  };

  // Abrir um serviço pendente vindo do sininho (a tela de destino consome
  // o id e depois limpa, para não reabrir ao voltar)
  const openPendingOrder = (id: string) => {
    goTo('manutencao', 'ordem');
    setPendingOrderId(id);
    setPendingPreventiveId(null);
  };

  const openPendingPreventive = (id: string) => {
    goTo('manutencao', 'corretiva');
    setPendingPreventiveId(id);
    setPendingOrderId(null);
  };

  const clearPending = () => {
    setPendingOrderId(null);
    setPendingPreventiveId(null);
  };

  const goBack = () => {
    const previous = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setTab(previous?.tab ?? 'inicio');
    setSub(previous?.sub ?? null);
    window.scrollTo(0, 0);
  };

  return (
    <AppContext.Provider
      value={{
        clients,
        products,
        maintenances,
        serviceOrders,
        companyFooter,
        team,
        inviteCode,
        loading,
        loadError,
        getClient,
        addClient,
        updateClient,
        deleteClient,
        addProduct,
        updateProduct,
        deleteProduct,
        addMaintenance,
        updateMaintenance,
        addCorretiva,
        updateCorretiva,
        deleteMaintenance,
        addServiceOrder,
        updateServiceOrder,
        deleteServiceOrder,
        pendingOrderId,
        pendingPreventiveId,
        openPendingOrder,
        openPendingPreventive,
        clearPending,
        deleteVendor,
        reload: refresh,
        regenerateInviteCode,
        tab,
        sub,
        goTo,
        goBack,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useApp(): AppState {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp deve ser usado dentro de <AppProvider>');
  return ctx;
}
