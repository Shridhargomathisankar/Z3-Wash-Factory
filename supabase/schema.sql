-- Z3 Wash Factory (by Z3 Connect) — Supabase Schema & Realtime Setup
-- Run this in Supabase Dashboard -> SQL Editor

-- 1. Bookings Table (Customer Portal -> Factory Portal Real-Time Sync)
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  job_code text not null,
  plate text not null,
  vehicle_plate text,
  vehicle_name text not null,
  customer_name text not null,
  base_service text not null,
  addons jsonb not null default '[]'::jsonb,
  slot_date text not null default 'Today',
  slot_time text not null,
  total_amount integer not null,
  advance_paid integer not null default 1000,
  balance_due integer not null,
  payment_status text not null default 'advance_paid',
  stage text not null default 'checked_in',
  bay_number text not null default 'BAY 01',
  technician text not null default 'Karthik Subramanian',
  image_url text,
  ai_notes jsonb not null default '{}'::jsonb,
  status_message text,
  status_updated_at text,
  elapsed_minutes integer not null default 1,
  created_at timestamptz not null default now()
);

alter table public.bookings add column if not exists vehicle_plate text;
alter table public.bookings add column if not exists status_message text;
alter table public.bookings add column if not exists status_updated_at text;
alter table public.bookings add column if not exists after_image_url text;

-- 2. Employees Registry Table (Factory Portal Space A — Default Absent)
create table if not exists public.employees (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  role text not null default 'Detailing Technician',
  assigned_bay text not null default 'BAY 01',
  photo_url text,
  today_status text not null default 'Absent',
  last_check_in text,
  created_at timestamptz not null default now()
);

-- 3. Attendance Table (Factory Portal Face ID Employee Check-In Logs)
create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  employee_id text,
  employee_name text not null,
  check_in_time text not null,
  assigned_bay text not null,
  status text not null default 'Present',
  snapshot_url text,
  created_at timestamptz not null default now()
);

-- 3. Customer Queries Table (Customer Contact Form -> Factory Queries Inbox)
create table if not exists public.queries (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  contact_info text not null,
  vehicle_plate text,
  message text not null,
  status text not null default 'New',
  reply_note text,
  created_at timestamptz not null default now()
);

-- 4. Stockroom Inventory Table (Factory Control Tower)
create table if not exists public.stock_items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null default 'Consumables',
  percent integer not null default 100,
  unit_label text not null default '',
  reorder_threshold integer not null default 20,
  updated_at timestamptz not null default now()
);

-- 5. Enable Row Level Security + Demo Prototype Policies
alter table public.bookings enable row level security;
alter table public.employees enable row level security;
alter table public.attendance enable row level security;
alter table public.queries enable row level security;

drop policy if exists "Allow public read employees" on public.employees;
create policy "Allow public read employees"
  on public.employees for select
  using (true);

drop policy if exists "Allow public insert employees" on public.employees;
create policy "Allow public insert employees"
  on public.employees for insert
  with check (true);

drop policy if exists "Allow public update employees" on public.employees;
create policy "Allow public update employees"
  on public.employees for update
  using (true)
  with check (true);

drop policy if exists "Allow public read bookings" on public.bookings;
create policy "Allow public read bookings"
  on public.bookings for select
  using (true);

drop policy if exists "Allow public insert bookings" on public.bookings;
create policy "Allow public insert bookings"
  on public.bookings for insert
  with check (true);

drop policy if exists "Allow public update bookings" on public.bookings;
create policy "Allow public update bookings"
  on public.bookings for update
  using (true)
  with check (true);

drop policy if exists "Allow public read attendance" on public.attendance;
create policy "Allow public read attendance"
  on public.attendance for select
  using (true);

drop policy if exists "Allow public insert attendance" on public.attendance;
create policy "Allow public insert attendance"
  on public.attendance for insert
  with check (true);

drop policy if exists "Allow public update attendance" on public.attendance;
create policy "Allow public update attendance"
  on public.attendance for update
  using (true)
  with check (true);

drop policy if exists "Allow public read queries" on public.queries;
create policy "Allow public read queries"
  on public.queries for select
  using (true);

drop policy if exists "Allow public insert queries" on public.queries;
create policy "Allow public insert queries"
  on public.queries for insert
  with check (true);

drop policy if exists "Allow public update queries" on public.queries;
create policy "Allow public update queries"
  on public.queries for update
  using (true)
  with check (true);

alter table public.stock_items enable row level security;

drop policy if exists "Allow public read stock_items" on public.stock_items;
create policy "Allow public read stock_items"
  on public.stock_items for select
  using (true);

drop policy if exists "Allow public insert stock_items" on public.stock_items;
create policy "Allow public insert stock_items"
  on public.stock_items for insert
  with check (true);

drop policy if exists "Allow public update stock_items" on public.stock_items;
create policy "Allow public update stock_items"
  on public.stock_items for update
  using (true)
  with check (true);

-- 6. Public Storage Buckets `car-scans` & `employee-faces`
insert into storage.buckets (id, name, public)
values ('car-scans', 'car-scans', true)
on conflict (id) do update set public = true;

insert into storage.buckets (id, name, public)
values ('employee-faces', 'employee-faces', true)
on conflict (id) do update set public = true;

drop policy if exists "Public read car-scans" on storage.objects;
create policy "Public read car-scans"
  on storage.objects for select
  using (bucket_id = 'car-scans');

drop policy if exists "Public upload car-scans" on storage.objects;
create policy "Public upload car-scans"
  on storage.objects for insert
  with check (bucket_id = 'car-scans');

drop policy if exists "Public update car-scans" on storage.objects;
create policy "Public update car-scans"
  on storage.objects for update
  using (bucket_id = 'car-scans');

drop policy if exists "Public read employee-faces" on storage.objects;
create policy "Public read employee-faces"
  on storage.objects for select
  using (bucket_id = 'employee-faces');

drop policy if exists "Public upload employee-faces" on storage.objects;
create policy "Public upload employee-faces"
  on storage.objects for insert
  with check (bucket_id = 'employee-faces');

drop policy if exists "Public update employee-faces" on storage.objects;
create policy "Public update employee-faces"
  on storage.objects for update
  using (bucket_id = 'employee-faces');

-- 6. Enable Realtime Replication for Live Bay, Employees, Attendance & Queries Updates
alter publication supabase_realtime add table public.bookings;
alter publication supabase_realtime add table public.employees;
alter publication supabase_realtime add table public.attendance;
alter publication supabase_realtime add table public.queries;
alter publication supabase_realtime add table public.stock_items;
