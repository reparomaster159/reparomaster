-- =====================================================================
-- ReparoMaster - MIGRAÇÃO v2: ordem aberta + números CL / PR / OS
-- Cole este arquivo inteiro em: Supabase > SQL Editor > New query > Run
-- Rode UMA VEZ, no projeto que já está no ar, ANTES de subir a versão nova
-- do app (GitHub / Cloudflare). Pode rodar de novo sem medo: tudo aqui
-- só cria o que ainda não existe e só preenche código de quem não tem.
-- Não apaga nenhum dado.
-- =====================================================================

-- ---------- 1. Colunas novas ----------
alter table public.clients add column if not exists code text not null default '';
alter table public.maintenances add column if not exists code text not null default '';
-- A corretiva usa estas colunas (no schema antigo elas não existiam):
alter table public.maintenances add column if not exists service text not null default '';
alter table public.maintenances add column if not exists service_time text not null default '';
alter table public.maintenances add column if not exists preventive_id uuid references public.maintenances(id) on delete set null;

-- ---------- 2. Tabela de ordens de serviço (cria só se ainda não existir) ----------
create table if not exists public.service_orders (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default public.current_company() references public.companies(id) on delete cascade,
  code text not null default '',
  client_id uuid not null references public.clients(id) on delete restrict,
  date date not null,
  order_time text not null default '',
  reported_problem text not null default '',
  service text not null default '',
  photos jsonb not null default '[]'::jsonb,
  footer_name text not null default '',
  footer_address text not null default '',
  created_by uuid default auth.uid(),
  created_by_name text not null default '',
  created_at timestamptz not null default now()
);
alter table public.service_orders add column if not exists code text not null default '';
create index if not exists service_orders_company_idx on public.service_orders (company_id);
create index if not exists service_orders_client_idx on public.service_orders (client_id);

alter table public.service_orders enable row level security;
do $$
begin
  create policy service_orders_select on public.service_orders
    for select to authenticated using (company_id = public.current_company());
exception when duplicate_object then null;
end $$;
do $$
begin
  create policy service_orders_insert on public.service_orders
    for insert to authenticated with check (company_id = public.current_company());
exception when duplicate_object then null;
end $$;
do $$
begin
  create policy service_orders_update on public.service_orders
    for update to authenticated using (company_id = public.current_company())
    with check (company_id = public.current_company());
exception when duplicate_object then null;
end $$;
do $$
begin
  create policy service_orders_delete on public.service_orders
    for delete to authenticated using (company_id = public.current_company() and public.is_admin());
exception when duplicate_object then null;
end $$;

-- Tempo real: a tabela passa a avisar o app quando uma ordem muda
do $$
begin
  alter publication supabase_realtime add table public.service_orders;
exception when others then null;
end $$;

-- ---------- 3. Preencher o número dos registros que já existem ----------
-- Clientes antigos: CL1, CL2... na ordem de cadastro, por empresa
update public.clients c
set code = 'CL' || sub.rn
from (
  select id, row_number() over (partition by company_id order by created_at, id) as rn
  from public.clients
  where code is null or code = ''
) sub
where c.id = sub.id;

-- Preventivas antigas: PR1, PR2... na ordem de cadastro, por empresa
update public.maintenances m
set code = 'PR' || sub.rn
from (
  select id, row_number() over (partition by company_id order by created_at, id) as rn
  from public.maintenances
  where kind = 'preventiva' and (code is null or code = '')
) sub
where m.id = sub.id;

-- Ordens de serviço antigas: OS1, OS2... na ordem de cadastro, por empresa
update public.service_orders o
set code = 'OS' || sub.rn
from (
  select id, row_number() over (partition by company_id order by created_at, id) as rn
  from public.service_orders
  where code is null or code = ''
) sub
where o.id = sub.id;

-- ---------- 4. Funções novas ----------
-- Rodapé da ordem (nome, endereço e telefone da empresa do usuário logado)
create or replace function public.company_footer()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'name', coalesce(trade_name, ''),
    'address', coalesce(nullif(trim(concat_ws(', ', address, number, district)), ''), coalesce(city, '')),
    'phone', coalesce(phone, '')
  )
  from public.companies
  where id = public.current_company()
$$;

-- Gravar o número PR de uma preventiva (o app chama depois de criar)
create or replace function public.set_maintenance_code(p_id uuid, p_code text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.maintenances
  set code = p_code
  where id = p_id and company_id = public.current_company();
end $$;

-- Executar uma ordem aberta: preencher o serviço executado (e as fotos)
create or replace function public.execute_service_order(p_id uuid, p_service text, p_photos jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_service is null or trim(p_service) = '' then
    raise exception 'Descreva o serviço executado.';
  end if;
  update public.service_orders
  set service = p_service,
      photos = coalesce(p_photos, '[]'::jsonb)
  where id = p_id and company_id = public.current_company();
  if not found then raise exception 'Ordem de serviço não encontrada.'; end if;
end $$;

revoke all on function public.company_footer() from public, anon;
revoke all on function public.set_maintenance_code(uuid, text) from public, anon;
revoke all on function public.execute_service_order(uuid, text, jsonb) from public, anon;
grant execute on function public.company_footer() to authenticated;
grant execute on function public.set_maintenance_code(uuid, text) to authenticated;
grant execute on function public.execute_service_order(uuid, text, jsonb) to authenticated;
