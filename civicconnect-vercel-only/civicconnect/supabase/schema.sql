-- CivicConnect database schema. Run in Supabase SQL Editor.
create extension if not exists pgcrypto;

do $$ begin
  create type public.user_role as enum ('citizen', 'officer', 'super_admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.complaint_status as enum
    ('submitted', 'under_review', 'assigned', 'in_progress', 'resolved', 'rejected');
exception when duplicate_object then null; end $$;

create table if not exists public.departments (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text,
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null,
  phone text,
  role public.user_role not null default 'citizen',
  department_id uuid references public.departments(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.officers (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles(id) on delete cascade,
  employee_code text unique,
  department_id uuid references public.departments(id),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.complaint_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text
);

create table if not exists public.complaints (
  id uuid primary key default gen_random_uuid(),
  complaint_number text not null unique,
  citizen_id uuid not null references public.profiles(id),
  category_id uuid references public.complaint_categories(id),
  department_id uuid references public.departments(id),
  title text not null,
  description text not null,
  location text,
  priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  status public.complaint_status not null default 'submitted',
  assigned_officer_id uuid references public.profiles(id),
  resolution_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  resolved_at timestamptz
);

create table if not exists public.complaint_assignments (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints(id) on delete cascade,
  officer_id uuid not null references public.profiles(id),
  assigned_by uuid not null references public.profiles(id),
  assigned_at timestamptz not null default now(),
  active boolean not null default true
);

create table if not exists public.complaint_history (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints(id) on delete cascade,
  actor_id uuid references public.profiles(id),
  old_status public.complaint_status,
  new_status public.complaint_status not null,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.complaint_attachments (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints(id) on delete cascade,
  storage_path text not null,
  original_filename text,
  content_type text,
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  message text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null unique references public.complaints(id) on delete cascade,
  citizen_id uuid not null references public.profiles(id),
  rating int not null check (rating between 1 and 5),
  comments text,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id),
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_complaints_citizen on public.complaints(citizen_id);
create index if not exists idx_complaints_officer on public.complaints(assigned_officer_id);
create index if not exists idx_complaints_status on public.complaints(status);
create index if not exists idx_complaints_created on public.complaints(created_at desc);
create index if not exists idx_history_complaint on public.complaint_history(complaint_id, created_at desc);

-- Generate human-readable, non-sequential tracking identifiers.
create or replace function public.set_complaint_number()
returns trigger language plpgsql as $$
begin
  if new.complaint_number is null or new.complaint_number = '' then
    new.complaint_number := 'CC-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  end if;
  return new;
end;
$$;
drop trigger if exists trg_complaint_number on public.complaints;
create trigger trg_complaint_number before insert on public.complaints
for each row execute function public.set_complaint_number();

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;
drop trigger if exists trg_profiles_updated on public.profiles;
create trigger trg_profiles_updated before update on public.profiles
for each row execute function public.touch_updated_at();
drop trigger if exists trg_complaints_updated on public.complaints;
create trigger trg_complaints_updated before update on public.complaints
for each row execute function public.touch_updated_at();

-- Create a citizen profile after Supabase Auth registration.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    new.email,
    'citizen'
  ) on conflict (id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.departments enable row level security;
alter table public.officers enable row level security;
alter table public.complaints enable row level security;
alter table public.complaint_categories enable row level security;
alter table public.complaint_assignments enable row level security;
alter table public.complaint_history enable row level security;
alter table public.complaint_attachments enable row level security;
alter table public.notifications enable row level security;
alter table public.feedback enable row level security;
alter table public.audit_logs enable row level security;

-- Authenticated users can read their own profile. Admin role is assigned only by trusted admin.
create policy "profile self read" on public.profiles for select to authenticated
using (id = auth.uid());
-- Profile updates are intentionally server-managed in this starter. Do not allow clients to change role fields.

create policy "departments readable" on public.departments for select to authenticated using (true);
create policy "categories readable" on public.complaint_categories for select to authenticated using (true);

create policy "citizen sees own complaints" on public.complaints for select to authenticated
using (
  citizen_id = auth.uid()
  or assigned_officer_id = auth.uid()
  or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'super_admin')
);
create policy "citizen creates own complaints" on public.complaints for insert to authenticated
with check (citizen_id = auth.uid());
create policy "authorized complaint updates" on public.complaints for update to authenticated
using (
  assigned_officer_id = auth.uid()
  or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'super_admin')
)
with check (
  assigned_officer_id = auth.uid()
  or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'super_admin')
);

create policy "history visible to complaint participants" on public.complaint_history for select to authenticated
using (exists (
  select 1 from public.complaints c where c.id = complaint_id
  and (c.citizen_id = auth.uid() or c.assigned_officer_id = auth.uid()
       or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'super_admin'))
));
create policy "notifications own" on public.notifications for select to authenticated using (user_id = auth.uid());
create policy "feedback own" on public.feedback for select to authenticated using (citizen_id = auth.uid());

-- The Flask API uses the service-role key and performs explicit role/ownership checks.
-- Never expose SUPABASE_SERVICE_ROLE_KEY to the browser.
insert into public.complaint_categories(name) values
('Roads & Infrastructure'), ('Water Supply'), ('Sanitation'), ('Street Lighting'),
('Public Safety'), ('Other')
on conflict (name) do nothing;
