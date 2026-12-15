import { ClipboardList, Home, Package, UserCog, Users } from 'lucide-react';
import AppHeader from '@/components/AppHeader';
import BottomNav, { type TabItem } from '@/components/BottomNav';
import { errorClass } from '@/components/formStyles';
import { AuthProvider, useAuth } from '@/data/auth';
import { AppProvider, useApp, type TabId } from '@/data/store';
import AuthScreen from '@/screens/AuthScreen';
import HomeScreen from '@/screens/HomeScreen';
import ClientsScreen from '@/screens/ClientsScreen';
import ProductsScreen from '@/screens/ProductsScreen';
import MaintenanceScreen from '@/screens/MaintenanceScreen';
import TeamScreen from '@/screens/TeamScreen';

const baseTabs: TabItem[] = [
  { id: 'inicio', label: 'Início', icon: Home },
  { id: 'clientes', label: 'Clientes', icon: Users },
  { id: 'produtos', label: 'Produtos', icon: Package },
  { id: 'manutencao', label: 'Manutenção', icon: ClipboardList },
];
const teamTab: TabItem = { id: 'equipe', label: 'Equipe', icon: UserCog };

function ActiveScreen({ tab }: { tab: TabId }) {
  switch (tab) {
    case 'clientes':
      return <ClientsScreen />;
    case 'produtos':
      return <ProductsScreen />;
    case 'manutencao':
      return <MaintenanceScreen />;
    case 'equipe':
      return <TeamScreen />;
    default:
      return <HomeScreen />;
  }
}

function Shell() {
  const { tab, goTo, loadError, loading } = useApp();
  const tabs = [...baseTabs, teamTab];

  return (
    <div className="min-h-screen bg-petrol">
      <AppHeader />
      <main className="mx-auto max-w-md px-5 pb-32 pt-6">
        {loadError && <p className={`${errorClass} mb-6`}>{loadError}</p>}
        {loading ? (
          <p className="py-16 text-center text-sm text-slate-400">Carregando os dados...</p>
        ) : (
          <ActiveScreen tab={tab} />
        )}
      </main>
      <BottomNav tabs={tabs} activeId={tab} onChange={(id) => goTo(id as TabId)} />
    </div>
  );
}

function MissingConfig() {
  return (
    <div className="min-h-screen bg-petrol">
      <main className="mx-auto max-w-md space-y-4 px-5 py-10">
        <h1 className="text-2xl font-bold text-white">Falta ligar o Supabase</h1>
        <p className="text-sm text-slate-300">
          Crie o arquivo <code className="rounded bg-petrol-card px-1.5 py-0.5">.env</code> na pasta do projeto (copie o{' '}
          <code className="rounded bg-petrol-card px-1.5 py-0.5">.env.example</code>) e preencha{' '}
          <code className="rounded bg-petrol-card px-1.5 py-0.5">VITE_SUPABASE_URL</code> e{' '}
          <code className="rounded bg-petrol-card px-1.5 py-0.5">VITE_SUPABASE_ANON_KEY</code>. Depois pare e rode o app de novo.
        </p>
        <p className="text-sm text-slate-400">O passo a passo completo está no arquivo SUPABASE.md.</p>
      </main>
    </div>
  );
}

function Gate() {
  const { configured, status, loggedIn } = useAuth();
  if (!configured) return <MissingConfig />;
  if (status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-petrol">
        <p className="text-sm text-slate-400">Carregando...</p>
      </div>
    );
  }
  if (!loggedIn) return <AuthScreen />;
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}

function App() {
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  );
}

export default App;
