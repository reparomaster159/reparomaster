-- =====================================================================
-- ReparoMaster - banco de dados (Supabase)
-- Cole este arquivo inteiro em: Supabase > SQL Editor > New query > Run
-- Rode uma única vez, em um projeto novo.
-- =====================================================================

-- ---------- Tabelas ----------

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  legal_name text not null,
  trade_name text not null default '',
  cnpj text not null default '',
  state_reg text not null default '',
  contact text not null default '',
  phone text not null default '',
  email text not null default '',
  cep text not null default '',
  address text not null default '',
  number text not null default '',
  district text not null default '',
  city text not null default '',
  state text not null default '',
  invite_code text not null unique,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  role text not null check (role in ('admin', 'vendedor')),
  username text not null,
  full_name text not null,
  photo text not null default '',
  cpf text not null default '',
  phone text not null default '',
  email text not null default '',
  cep text not null default '',
  address text not null default '',
  number text not null default '',
  district text not null default '',
  city text not null default '',
  state text not null default '',
  created_at timestamptz not null default now()
);
create unique index profiles_username_key on public.profiles (lower(username));
create index profiles_company_idx on public.profiles (company_id);

-- Funções auxiliares (usadas pelas regras de segurança)
create or replace function public.current_company()
returns uuid language sql stable security definer set search_path = public as $$
  select company_id from public.profiles where id = auth.uid()
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'admin' from public.profiles where id = auth.uid()), false)
$$;

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default public.current_company() references public.companies(id) on delete cascade,
  name text not null,
  document_type text not null default 'cpf' check (document_type in ('cpf', 'cnpj')),
  document text not null default '',
  registered_at date,
  contact text not null default '',
  phone text not null default '',
  email text not null default '',
  cep text not null default '',
  address text not null default '',
  number text not null default '',
  district text not null default '',
  city text not null default '',
  state text not null default '',
  notes text not null default '',
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index clients_company_idx on public.clients (company_id);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default public.current_company() references public.companies(id) on delete cascade,
  category text not null check (category in ('lavanderia', 'cozinha', 'diluidores')),
  name text not null,
  description text not null default '',
  quantity integer not null default 0 check (quantity >= 0),
  notes text not null default '',
  image text not null default '',
  registered_at date,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index products_company_idx on public.products (company_id);

create table public.maintenances (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default public.current_company() references public.companies(id) on delete cascade,
  kind text not null check (kind in ('preventiva', 'corretiva')),
  date date not null,
  client_id uuid not null references public.clients(id) on delete restrict,
  next_date date,
  photos jsonb not null default '[]'::jsonb,
  created_by uuid default auth.uid(),
  created_by_name text not null default '',
  created_at timestamptz not null default now()
);
create index maintenances_company_idx on public.maintenances (company_id);

create table public.maintenance_items (
  id uuid primary key default gen_random_uuid(),
  maintenance_id uuid not null references public.maintenances(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null default '',
  quantity integer not null check (quantity > 0)
);
create index maintenance_items_maintenance_idx on public.maintenance_items (maintenance_id);

-- Histórico de movimentação do estoque (entrada, baixa por manutenção, estorno)
create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null default '',
  kind text not null check (kind in ('entrada', 'baixa', 'estorno')),
  quantity integer not null,
  user_id uuid,
  user_name text not null default '',
  created_at timestamptz not null default now()
);
create index stock_movements_company_idx on public.stock_movements (company_id, created_at desc);

-- ---------- Segurança (RLS) ----------
-- Todos da mesma empresa veem tudo. Só o administrador exclui.

alter table public.companies enable row level security;
alter table public.profiles enable row level security;
alter table public.clients enable row level security;
alter table public.products enable row level security;
alter table public.maintenances enable row level security;
alter table public.maintenance_items enable row level security;
alter table public.stock_movements enable row level security;

create policy companies_select on public.companies
  for select to authenticated using (id = public.current_company() and public.is_admin());

create policy profiles_select on public.profiles
  for select to authenticated using (company_id = public.current_company());

-- clients e products: todos veem, cadastram e editam; só admin exclui
do $$
declare t text;
begin
  foreach t in array array['clients', 'products'] loop
    execute format('create policy %I on public.%I for select to authenticated using (company_id = public.current_company())', t || '_select', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (company_id = public.current_company())', t || '_insert', t);
    execute format('create policy %I on public.%I for update to authenticated using (company_id = public.current_company()) with check (company_id = public.current_company())', t || '_update', t);
    execute format('create policy %I on public.%I for delete to authenticated using (company_id = public.current_company() and public.is_admin())', t || '_delete', t);
  end loop;
end $$;

-- manutenções, itens e movimentações: todos veem; gravação só pelas funções abaixo
do $$
declare t text;
begin
  foreach t in array array['maintenances', 'maintenance_items', 'stock_movements'] loop
    execute format('create policy %I on public.%I for select to authenticated using (company_id = public.current_company())', t || '_select', t);
  end loop;
end $$;

revoke all on all tables in schema public from anon;

-- ---------- Funções ----------

create or replace function public.new_invite_code()
returns text language plpgsql volatile set search_path = public, extensions as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code text := '';
  i int;
begin
  for i in 1..8 loop
    code := code || substr(alphabet, 1 + (get_byte(gen_random_bytes(1), 0) % 32), 1);
  end loop;
  return code;
end $$;

-- Cria o perfil do usuário que acabou de se cadastrar no login do Supabase
create or replace function public._insert_profile(p_company uuid, p_role text, p_profile jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_username text := lower(trim(coalesce(p_profile->>'username', '')));
  v_email text;
begin
  if v_uid is null then raise exception 'Faça login para continuar.'; end if;
  if exists (select 1 from public.profiles where id = v_uid) then
    raise exception 'Este usuário já possui cadastro.';
  end if;
  if v_username !~ '^[a-z0-9._-]{3,30}$' then
    raise exception 'Usuário inválido. Use 3 a 30 letras, números, ponto, hífen ou sublinhado.';
  end if;
  select email into v_email from auth.users where id = v_uid;
  if v_email is distinct from v_username || '@reparomaster.app' then
    raise exception 'Usuário não confere com o login.';
  end if;
  if trim(coalesce(p_profile->>'full_name', '')) = '' then
    raise exception 'Informe o nome completo.';
  end if;

  insert into public.profiles (id, company_id, role, username, full_name, photo, cpf, phone, email, cep, address, number, district, city, state)
  values (
    v_uid, p_company, p_role, v_username,
    trim(p_profile->>'full_name'),
    coalesce(p_profile->>'photo', ''),
    coalesce(p_profile->>'cpf', ''),
    coalesce(p_profile->>'phone', ''),
    coalesce(p_profile->>'email', ''),
    coalesce(p_profile->>'cep', ''),
    coalesce(p_profile->>'address', ''),
    coalesce(p_profile->>'number', ''),
    coalesce(p_profile->>'district', ''),
    coalesce(p_profile->>'city', ''),
    coalesce(p_profile->>'state', '')
  );
end $$;

-- Administrador: cria a empresa e o próprio perfil
create or replace function public.register_admin(p_company jsonb, p_profile jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_company uuid;
begin
  if auth.uid() is null then raise exception 'Faça login para continuar.'; end if;
  if exists (select 1 from public.profiles where id = auth.uid()) then
    raise exception 'Este usuário já possui cadastro.';
  end if;
  if trim(coalesce(p_company->>'legal_name', '')) = '' then
    raise exception 'Informe a razão social.';
  end if;

  insert into public.companies (legal_name, trade_name, cnpj, state_reg, contact, phone, email, cep, address, number, district, city, state, invite_code)
  values (
    trim(p_company->>'legal_name'),
    coalesce(p_company->>'trade_name', ''),
    coalesce(p_company->>'cnpj', ''),
    coalesce(p_company->>'state_reg', ''),
    coalesce(p_company->>'contact', ''),
    coalesce(p_company->>'phone', ''),
    coalesce(p_company->>'email', ''),
    coalesce(p_company->>'cep', ''),
    coalesce(p_company->>'address', ''),
    coalesce(p_company->>'number', ''),
    coalesce(p_company->>'district', ''),
    coalesce(p_company->>'city', ''),
    coalesce(p_company->>'state', ''),
    public.new_invite_code()
  )
  returning id into v_company;

  perform public._insert_profile(v_company, 'admin', p_profile);
end $$;

-- Vendedor: entra na empresa pelo código de convite
create or replace function public.register_vendor(p_code text, p_profile jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_company uuid;
begin
  if auth.uid() is null then raise exception 'Faça login para continuar.'; end if;
  select id into v_company from public.companies where invite_code = upper(trim(coalesce(p_code, '')));
  if v_company is null then raise exception 'Código de convite inválido.'; end if;
  perform public._insert_profile(v_company, 'vendedor', p_profile);
end $$;

-- Confere o código antes de criar o login (pode ser chamada sem estar logado)
create or replace function public.check_invite_code(p_code text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.companies where invite_code = upper(trim(coalesce(p_code, ''))))
$$;

-- Administrador: gera um novo código de convite
create or replace function public.regenerate_invite_code()
returns text language plpgsql security definer set search_path = public, extensions as $$
declare
  v_code text := public.new_invite_code();
begin
  if not public.is_admin() then raise exception 'Somente o administrador pode fazer isso.'; end if;
  update public.companies set invite_code = v_code where id = public.current_company();
  return v_code;
end $$;

-- Administrador: remove um vendedor (apaga o login e o perfil)
create or replace function public.delete_vendor(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Somente o administrador pode excluir vendedores.'; end if;
  if not exists (
    select 1 from public.profiles
    where id = p_id and company_id = public.current_company() and role = 'vendedor'
  ) then
    raise exception 'Vendedor não encontrado.';
  end if;
  delete from auth.users where id = p_id;
end $$;

-- Entrada de produtos: soma ao estoque e registra a movimentação
create or replace function public.add_stock(p_product_id uuid, p_qty integer)
returns integer language plpgsql security definer set search_path = public as $$
declare
  v_company uuid := public.current_company();
  v_name text;
  v_new integer;
begin
  if v_company is null then raise exception 'Sem permissão.'; end if;
  if p_qty is null or p_qty <= 0 then raise exception 'Informe uma quantidade maior que zero.'; end if;

  update public.products set quantity = quantity + p_qty
  where id = p_product_id and company_id = v_company
  returning name, quantity into v_name, v_new;
  if not found then raise exception 'Produto não encontrado.'; end if;

  insert into public.stock_movements (company_id, product_id, product_name, kind, quantity, user_id, user_name)
  values (v_company, p_product_id, v_name, 'entrada', p_qty, auth.uid(),
          coalesce((select full_name from public.profiles where id = auth.uid()), ''));
  return v_new;
end $$;

-- Registra a manutenção e dá baixa no estoque (tudo ou nada)
create or replace function public.create_maintenance(
  p_kind text, p_date date, p_client_id uuid, p_next_date date, p_photos jsonb, p_items jsonb
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_company uuid := public.current_company();
  v_uid uuid := auth.uid();
  v_user text;
  v_id uuid;
  v_prod public.products;
  r record;
begin
  if v_company is null then raise exception 'Sem permissão.'; end if;
  if p_kind not in ('preventiva', 'corretiva') then raise exception 'Tipo de manutenção inválido.'; end if;
  if p_date is null then raise exception 'Informe a data.'; end if;
  if not exists (select 1 from public.clients where id = p_client_id and company_id = v_company) then
    raise exception 'Cliente não encontrado.';
  end if;
  v_user := coalesce((select full_name from public.profiles where id = v_uid), '');

  -- confere o estoque (trava os produtos até o fim)
  for r in
    select (i->>'product_id')::uuid as product_id, sum((i->>'quantity')::int) as qty
    from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) i
    group by 1
  loop
    if r.qty <= 0 then raise exception 'Quantidade inválida.'; end if;
    select * into v_prod from public.products where id = r.product_id and company_id = v_company for update;
    if not found then raise exception 'Um dos produtos selecionados não existe mais.'; end if;
    if r.qty > v_prod.quantity then
      raise exception 'Estoque insuficiente de "%": disponível %.', v_prod.name, v_prod.quantity;
    end if;
  end loop;

  insert into public.maintenances (company_id, kind, date, client_id, next_date, photos, created_by, created_by_name)
  values (v_company, p_kind, p_date, p_client_id, p_next_date, coalesce(p_photos, '[]'::jsonb), v_uid, v_user)
  returning id into v_id;

  insert into public.maintenance_items (maintenance_id, company_id, product_id, product_name, quantity)
  select v_id, v_company, p.id, p.name, (i->>'quantity')::int
  from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) i
  join public.products p on p.id = (i->>'product_id')::uuid and p.company_id = v_company;

  for r in
    select (i->>'product_id')::uuid as product_id, sum((i->>'quantity')::int) as qty
    from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) i
    group by 1
  loop
    update public.products set quantity = quantity - r.qty where id = r.product_id;
    insert into public.stock_movements (company_id, product_id, product_name, kind, quantity, user_id, user_name)
    select v_company, p.id, p.name, 'baixa', r.qty, v_uid, v_user from public.products p where p.id = r.product_id;
  end loop;

  return v_id;
end $$;

-- Administrador: exclui a manutenção e devolve os produtos ao estoque
create or replace function public.delete_maintenance(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_company uuid := public.current_company();
  v_user text;
  r record;
begin
  if not public.is_admin() then raise exception 'Somente o administrador pode excluir.'; end if;
  perform 1 from public.maintenances where id = p_id and company_id = v_company;
  if not found then raise exception 'Manutenção não encontrada.'; end if;
  v_user := coalesce((select full_name from public.profiles where id = auth.uid()), '');

  for r in
    select product_id, max(product_name) as product_name, sum(quantity) as qty
    from public.maintenance_items
    where maintenance_id = p_id and product_id is not null
    group by product_id
  loop
    update public.products set quantity = quantity + r.qty where id = r.product_id and company_id = v_company;
    insert into public.stock_movements (company_id, product_id, product_name, kind, quantity, user_id, user_name)
    values (v_company, r.product_id, r.product_name, 'estorno', r.qty, auth.uid(), v_user);
  end loop;

  delete from public.maintenances where id = p_id;
end $$;

-- Quem pode chamar cada função
revoke all on function public._insert_profile(uuid, text, jsonb) from public, anon, authenticated;
revoke all on function public.new_invite_code() from public, anon, authenticated;

revoke all on function public.register_admin(jsonb, jsonb) from public, anon;
revoke all on function public.register_vendor(text, jsonb) from public, anon;
revoke all on function public.regenerate_invite_code() from public, anon;
revoke all on function public.delete_vendor(uuid) from public, anon;
revoke all on function public.add_stock(uuid, integer) from public, anon;
revoke all on function public.create_maintenance(text, date, uuid, date, jsonb, jsonb) from public, anon;
revoke all on function public.delete_maintenance(uuid) from public, anon;
grant execute on function public.register_admin(jsonb, jsonb) to authenticated;
grant execute on function public.register_vendor(text, jsonb) to authenticated;
grant execute on function public.regenerate_invite_code() to authenticated;
grant execute on function public.delete_vendor(uuid) to authenticated;
grant execute on function public.add_stock(uuid, integer) to authenticated;
grant execute on function public.create_maintenance(text, date, uuid, date, jsonb, jsonb) to authenticated;
grant execute on function public.delete_maintenance(uuid) to authenticated;
grant execute on function public.check_invite_code(text) to anon, authenticated;

-- ---------- Atualização em tempo real ----------
alter publication supabase_realtime add table public.clients;
alter publication supabase_realtime add table public.products;
alter publication supabase_realtime add table public.maintenances;
alter publication supabase_realtime add table public.profiles;
