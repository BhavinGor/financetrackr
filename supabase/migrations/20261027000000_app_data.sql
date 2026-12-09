-- FinanceTrackr application data on Supabase Postgres.
--
-- Replaces the earlier uuid-keyed draft tables (supabase/schema.sql) with the model the app actually
-- uses (text ids such as 'tx_ab12', fuel and investment details in extension tables). Every table is
-- protected by row-level security: a signed-in user can only see and change their own rows.
-- Run once; it refuses to run if the draft tables hold data.

do $$
declare t text; n bigint;
begin
  foreach t in array array['accounts','transactions','budgets','vehicles','fuel_transactions','investment_transactions','custom_categories'] loop
    if to_regclass('public.' || t) is not null then
      execute format('select count(*) from public.%I', t) into n;
      if n > 0 then raise exception 'public.% already has % rows; refusing to drop it', t, n; end if;
    end if;
  end loop;
end $$;

drop table if exists public.fuel_transactions, public.investment_transactions cascade;
drop table if exists public.fuel_extensions, public.investment_extensions cascade;
drop table if exists public.transactions, public.custom_categories, public.budgets, public.vehicles, public.accounts cascade;

create table public.accounts (
  id           text primary key,
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name         text not null,
  type         text not null default 'Savings',
  bank_name    text not null default '',
  balance      numeric not null default 0,
  currency     text not null default 'INR',
  limit_amount numeric,
  due_date     text,
  created_at   timestamptz not null default now()
);

create table public.transactions (
  id          text primary key,
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date        date not null,
  amount      numeric not null,
  type        text not null,
  category    text not null default 'Other',
  description text not null default '',
  account_id  text,
  source      text default 'manual',
  notes       text,
  created_at  timestamptz not null default now()
);

create table public.budgets (
  id           text primary key,
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  category     text not null,
  limit_amount numeric not null default 0,
  period       text not null default 'monthly',
  created_at   timestamptz not null default now(),
  unique (user_id, category)
);

create table public.vehicles (
  id            text primary key,
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name          text not null,
  make          text not null default '',
  model         text not null default '',
  year          integer not null default 2024,
  license_plate text not null default '',
  mileage       numeric not null default 0,
  type          text,
  created_at    timestamptz not null default now()
);

create table public.fuel_extensions (
  transaction_id text primary key references public.transactions(id) on delete cascade,
  user_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  vehicle_id     text not null references public.vehicles(id) on delete cascade,
  liters         numeric not null default 0,
  mileage        numeric
);

create table public.investment_extensions (
  transaction_id  text primary key references public.transactions(id) on delete cascade,
  user_id         uuid not null default auth.uid() references auth.users(id) on delete cascade,
  investment_type text not null default 'Other',
  asset_name      text not null default '',
  quantity        numeric,
  price_per_unit  numeric,
  current_value   numeric
);

create table public.custom_categories (
  id         bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name       text not null,
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

create index transactions_user_date_idx on public.transactions (user_id, date desc);
create index transactions_account_idx   on public.transactions (account_id);
create index accounts_user_idx          on public.accounts (user_id);
create index vehicles_user_idx          on public.vehicles (user_id);
create index fuel_vehicle_idx           on public.fuel_extensions (vehicle_id);
create index fuel_user_idx              on public.fuel_extensions (user_id);
create index investment_user_idx        on public.investment_extensions (user_id);

-- Row-level security -----------------------------------------------------------------------------

alter table public.accounts              enable row level security;
alter table public.transactions          enable row level security;
alter table public.budgets               enable row level security;
alter table public.vehicles              enable row level security;
alter table public.fuel_extensions       enable row level security;
alter table public.investment_extensions enable row level security;
alter table public.custom_categories     enable row level security;

create policy own_rows on public.accounts          for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_rows on public.transactions      for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_rows on public.budgets           for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_rows on public.vehicles          for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_rows on public.custom_categories for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Extensions must also hang off the caller's own transaction (and vehicle), not just carry their user_id.
create policy own_rows on public.fuel_extensions for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.transactions t where t.id = transaction_id and t.user_id = (select auth.uid()))
    and exists (select 1 from public.vehicles v where v.id = vehicle_id and v.user_id = (select auth.uid()))
  );
create policy own_rows on public.investment_extensions for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.transactions t where t.id = transaction_id and t.user_id = (select auth.uid()))
  );

revoke all on public.accounts, public.transactions, public.budgets, public.vehicles,
              public.fuel_extensions, public.investment_extensions, public.custom_categories from anon;
grant select, insert, update, delete on public.accounts, public.transactions, public.budgets, public.vehicles,
              public.fuel_extensions, public.investment_extensions, public.custom_categories to authenticated;

-- Functions (security invoker, so RLS applies) ---------------------------------------------------

-- Insert or update a transaction together with its optional fuel / investment details, atomically.
-- Passing neither detail removes any existing ones (the category changed away from fuel/investment).
create or replace function public.save_transaction(tx jsonb, fuel jsonb default null, inv jsonb default null)
returns text language plpgsql security invoker set search_path = public as $$
declare tid text := tx->>'id';
begin
  insert into transactions (id, date, amount, type, category, description, account_id, source, notes)
  values (tid, (tx->>'date')::date, (tx->>'amount')::numeric, coalesce(tx->>'type', 'Expense'),
          coalesce(tx->>'category', 'Other'), coalesce(tx->>'description', ''), nullif(tx->>'accountId', ''),
          coalesce(tx->>'source', 'manual'), tx->>'notes')
  on conflict (id) do update set
    date = excluded.date, amount = excluded.amount, type = excluded.type, category = excluded.category,
    description = excluded.description, account_id = excluded.account_id, source = excluded.source,
    notes = excluded.notes
  where transactions.user_id = (select auth.uid());

  if not exists (select 1 from transactions where id = tid and user_id = (select auth.uid())) then
    raise exception 'Transaction % not found', tid using errcode = 'P0002';
  end if;

  delete from fuel_extensions where transaction_id = tid;
  delete from investment_extensions where transaction_id = tid;

  if fuel is not null then
    insert into fuel_extensions (transaction_id, vehicle_id, liters, mileage)
    values (tid, fuel->>'vehicleId', coalesce((fuel->>'liters')::numeric, 0), (fuel->>'mileage')::numeric);
  elsif inv is not null then
    insert into investment_extensions (transaction_id, investment_type, asset_name, quantity, price_per_unit, current_value)
    values (tid, coalesce(inv->>'investmentType', 'Other'), coalesce(inv->>'assetName', 'Investment'),
            (inv->>'quantity')::numeric, (inv->>'pricePerUnit')::numeric,
            coalesce((inv->>'currentValue')::numeric, (tx->>'amount')::numeric));
  end if;
  return tid;
end $$;

-- Deleting an account also deletes its transactions (their fuel / investment details cascade).
create or replace function public.delete_account(account_id text)
returns void language sql security invoker set search_path = public as $$
  delete from transactions where transactions.account_id = delete_account.account_id;
  delete from accounts where id = delete_account.account_id;
$$;

-- Replace the caller's whole budget list.
create or replace function public.save_budgets(items jsonb)
returns void language plpgsql security invoker set search_path = public as $$
begin
  delete from budgets where user_id = (select auth.uid());
  insert into budgets (id, category, limit_amount, period)
  select b->>'id', b->>'category', coalesce((b->>'limit')::numeric, 0), coalesce(b->>'period', 'monthly')
  from jsonb_array_elements(items) b;
end $$;

revoke all on function public.save_transaction(jsonb, jsonb, jsonb), public.delete_account(text), public.save_budgets(jsonb) from public, anon;
grant execute on function public.save_transaction(jsonb, jsonb, jsonb), public.delete_account(text), public.save_budgets(jsonb) to authenticated;
