-- LeAYN client portal. Every rule about who can see what lives here, not in the web page.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create table private.admins (user_id uuid primary key references auth.users on delete cascade);

create table public.shops (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  owner_name text not null default '' check (char_length(owner_name) <= 80),
  phone text not null default '' check (char_length(phone) <= 20),
  email text not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 120),
  plan smallint not null default 1 check (plan in (1, 2)),
  setup numeric(10,2) not null check (setup >= 0),
  monthly numeric(10,2) not null check (monthly >= 0),
  live_on date,
  renew_on date,
  site text not null default '' check (site = '' or site ~ '^https://'),
  active boolean not null default true,
  created_at timestamptz not null default now());

create table public.members (
  shop_id uuid not null references public.shops on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  primary key (shop_id, user_id));
create index on public.members (user_id);

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  no bigint generated always as identity (start with 1001) unique,
  shop_id uuid not null references public.shops on delete restrict,
  kind text not null check (kind in ('setup', 'monthly', 'extra')),
  period date,
  label text not null default '' check (char_length(label) <= 120),
  amount numeric(10,2) not null check (amount > 0),
  due_on date not null,
  status text not null default 'due' check (status in ('due', 'paid', 'void')),
  pay_url text not null default '' check (pay_url = '' or pay_url ~ '^https://'),
  method text not null default '' check (char_length(method) <= 40),
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  check ((kind = 'monthly') = (period is not null)),
  unique (shop_id, period));

create table public.tickets (
  id uuid primary key default gen_random_uuid(),
  no bigint generated always as identity (start with 101) unique,
  shop_id uuid not null references public.shops on delete cascade,
  kind text not null check (kind in ('broken', 'change', 'question')),
  subject text not null check (char_length(subject) between 1 and 120),
  status text not null default 'open' check (status in ('open', 'answered', 'closed')),
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now());
create index on public.tickets (shop_id, updated_at desc);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.tickets on delete cascade,
  author uuid not null default auth.uid() references auth.users on delete cascade,
  staff boolean not null default false,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now());
create index on public.messages (ticket_id, created_at);
create index on public.messages (author, created_at);

-- An admin counts only after the second sign-in step (authenticator code), so a stolen password is not enough
create function private.is_admin() returns boolean language sql stable security definer set search_path = '' as
$$ select coalesce(auth.jwt() ->> 'aal', '') = 'aal2' and exists (select 1 from private.admins a where a.user_id = auth.uid()) $$;
create function private.my_shop(s uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.members m where m.shop_id = s and m.user_id = auth.uid()) $$;
create function private.my_ticket(t uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.tickets k join public.members m on m.shop_id = k.shop_id where k.id = t and m.user_id = auth.uid()) $$;
revoke all on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;

-- Tells the page which screen to show. It gives no access by itself.
create function public.my_role() returns text language sql stable security definer set search_path = '' as
$$ select case when exists (select 1 from private.admins a where a.user_id = auth.uid()) then 'admin' else 'client' end $$;
revoke all on function public.my_role() from public, anon;
grant execute on function public.my_role() to authenticated;

-- The database decides who a message is from, reopens the ticket, and slows down floods
create function private.on_message() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.author := auth.uid(); new.staff := private.is_admin(); new.created_at := now();
  if not new.staff and (select count(*) from public.messages m where m.author = new.author and m.created_at > now() - interval '1 hour') >= 40 then
    raise exception 'too many messages, try again later'; end if;
  update public.tickets set updated_at = now(), status = case when new.staff then 'answered' else 'open' end where id = new.ticket_id;
  return new;
end $$;
create trigger on_message before insert on public.messages for each row execute function private.on_message();
create function private.on_ticket() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    new.status := 'open'; new.created_at := now(); new.updated_at := now();
    if (select count(*) from public.tickets t where t.shop_id = new.shop_id and t.created_at > now() - interval '1 day') >= 10 then
      raise exception 'too many requests today'; end if;
  end if;
  return new;
end $$;
create trigger on_ticket before insert on public.tickets for each row execute function private.on_ticket();

alter table private.admins enable row level security;
alter table public.shops enable row level security;
alter table public.members enable row level security;
alter table public.invoices enable row level security;
alter table public.tickets enable row level security;
alter table public.messages enable row level security;

revoke all on public.shops, public.members, public.invoices, public.tickets, public.messages from anon, authenticated;
grant select, insert, update on public.shops, public.invoices to authenticated;
grant select on public.members to authenticated;
grant select, insert, update (status) on public.tickets to authenticated;
grant select, insert (ticket_id, body) on public.messages to authenticated;

create policy see on public.shops for select to authenticated using ((select private.is_admin()) or private.my_shop(id));
create policy add on public.shops for insert to authenticated with check ((select private.is_admin()));
create policy edit on public.shops for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy see on public.members for select to authenticated using ((select private.is_admin()) or user_id = (select auth.uid()));
create policy see on public.invoices for select to authenticated using ((select private.is_admin()) or (private.my_shop(shop_id) and status <> 'void'));
create policy add on public.invoices for insert to authenticated with check ((select private.is_admin()));
create policy edit on public.invoices for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy see on public.tickets for select to authenticated using ((select private.is_admin()) or private.my_shop(shop_id));
create policy add on public.tickets for insert to authenticated with check ((select private.is_admin()) or private.my_shop(shop_id));
create policy edit on public.tickets for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy see on public.messages for select to authenticated using ((select private.is_admin()) or private.my_ticket(ticket_id));
create policy add on public.messages for insert to authenticated with check ((select private.is_admin()) or private.my_ticket(ticket_id));

-- For the invite function only: it uses the service key, which the web page never has
create function public.is_admin_user(u uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from private.admins a where a.user_id = u) $$;
revoke all on function public.is_admin_user(uuid) from public, anon, authenticated;
grant execute on function public.is_admin_user(uuid) to service_role;
grant select, insert, update on public.members to service_role;
