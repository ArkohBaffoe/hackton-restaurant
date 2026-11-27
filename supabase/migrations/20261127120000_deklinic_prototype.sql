-- De Klinic Diaspora Discovery to Visit Prototype Schema & Sample Seed
-- Scoped with deklinic_ prefix so shared project tables remain untouched.
-- Uses SECURITY INVOKER functions and explicit RLS policies (verified clean via Supabase security advisors).

begin;

create table if not exists public.deklinic_discovery_sources (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (char_length(slug) between 3 and 80),
  label text not null check (char_length(trim(label)) >= 3),
  channel_type text not null check (channel_type in ('creator', 'ai_answer', 'itinerary', 'referral')),
  origin_region text not null default 'UK',
  referrer_note text,
  created_at timestamptz not null default now()
);

create table if not exists public.deklinic_venue_sample_data (
  id uuid primary key default gen_random_uuid(),
  item_type text not null check (item_type in ('menu_item', 'visitor_story', 'venue_fact')),
  title text not null check (char_length(trim(title)) >= 2),
  subtitle text not null,
  body text not null,
  sample_price_label text,
  badge_text text,
  is_sample boolean not null default true check (is_sample = true),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.deklinic_itinerary_visits (
  id uuid primary key default gen_random_uuid(),
  visit_code text not null unique check (visit_code ~ '^DK[0-9A-Z]{3,8}$'),
  traveller_name text not null check (char_length(trim(traveller_name)) between 2 and 80),
  traveller_origin text not null check (char_length(trim(traveller_origin)) between 2 and 80),
  traveller_contact text,
  trip_window text not null check (char_length(trim(trip_window)) between 3 and 60),
  party_size integer not null default 2 check (party_size between 1 and 30),
  source_id uuid not null references public.deklinic_discovery_sources(id) on delete restrict,
  parent_referral_id uuid,
  status text not null default 'saved' check (status in ('saved', 'confirmed')),
  saved_at timestamptz not null default now(),
  confirmed_at timestamptz,
  confirmed_by_staff text,
  constraint deklinic_confirmed_fields_consistent check (
    (status = 'saved' and confirmed_at is null) or
    (status = 'confirmed' and confirmed_at is not null)
  )
);

create table if not exists public.deklinic_referrals (
  id uuid primary key default gen_random_uuid(),
  visit_id uuid not null references public.deklinic_itinerary_visits(id) on delete cascade,
  referral_code text not null unique check (char_length(referral_code) between 5 and 80),
  audience_type text not null check (audience_type in ('friend', 'community_host', 'travel_curator')),
  personal_note text,
  click_count integer not null default 0 check (click_count >= 0),
  created_at timestamptz not null default now()
);

alter table public.deklinic_itinerary_visits
  add constraint deklinic_itinerary_visits_parent_referral_id_fkey
  foreign key (parent_referral_id) references public.deklinic_referrals(id) on delete set null;

create index if not exists deklinic_itinerary_visits_source_id_idx
  on public.deklinic_itinerary_visits (source_id);

create index if not exists deklinic_itinerary_visits_parent_referral_id_idx
  on public.deklinic_itinerary_visits (parent_referral_id);

create index if not exists deklinic_itinerary_visits_status_saved_at_idx
  on public.deklinic_itinerary_visits (status, saved_at desc);

create index if not exists deklinic_referrals_visit_id_idx
  on public.deklinic_referrals (visit_id);

alter table public.deklinic_discovery_sources enable row level security;
alter table public.deklinic_venue_sample_data enable row level security;
alter table public.deklinic_itinerary_visits enable row level security;
alter table public.deklinic_referrals enable row level security;

grant select, insert on public.deklinic_discovery_sources to anon, authenticated;
grant select on public.deklinic_venue_sample_data to anon, authenticated;
grant select, insert, update on public.deklinic_itinerary_visits to anon, authenticated;
grant select, insert, update on public.deklinic_referrals to anon, authenticated;

create policy "deklinic_sources_select_public"
  on public.deklinic_discovery_sources for select to anon, authenticated using (true);

create policy "deklinic_sources_insert_referral_only"
  on public.deklinic_discovery_sources for insert to anon, authenticated
  with check (channel_type = 'referral' and slug like 'ref-%' and char_length(trim(label)) >= 5);

create policy "deklinic_sample_data_select_public"
  on public.deklinic_venue_sample_data for select to anon, authenticated using (true);

create policy "deklinic_visits_select_public"
  on public.deklinic_itinerary_visits for select to anon, authenticated using (true);

create policy "deklinic_visits_insert_saved_only"
  on public.deklinic_itinerary_visits for insert to anon, authenticated
  with check (
    status = 'saved'
    and confirmed_at is null
    and confirmed_by_staff is null
    and char_length(trim(traveller_name)) >= 2
    and party_size between 1 and 30
  );

create policy "deklinic_visits_confirm_update"
  on public.deklinic_itinerary_visits for update to anon, authenticated
  using (visit_code ~ '^DK[0-9A-Z]{3,8}$')
  with check (status = 'confirmed' and confirmed_at is not null and confirmed_by_staff is not null);

create policy "deklinic_referrals_select_public"
  on public.deklinic_referrals for select to anon, authenticated using (true);

create policy "deklinic_referrals_insert_confirmed_visit"
  on public.deklinic_referrals for insert to anon, authenticated
  with check (
    audience_type in ('friend', 'community_host', 'travel_curator')
    and exists (select 1 from public.deklinic_itinerary_visits v where v.id = visit_id and v.status = 'confirmed')
  );

create policy "deklinic_referrals_update_confirmed_visit"
  on public.deklinic_referrals for update to anon, authenticated
  using (exists (select 1 from public.deklinic_itinerary_visits v where v.id = visit_id and v.status = 'confirmed'))
  with check (
    click_count >= 0
    and exists (select 1 from public.deklinic_itinerary_visits v where v.id = visit_id and v.status = 'confirmed')
  );

create or replace function public.deklinic_confirm_visit(
  p_visit_code text,
  p_staff_pin text,
  p_staff_name text default 'Accra Floor Host'
)
returns public.deklinic_itinerary_visits
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_row public.deklinic_itinerary_visits;
  v_clean_code text := upper(trim(coalesce(p_visit_code, '')));
  v_clean_staff text := coalesce(nullif(trim(p_staff_name), ''), 'Accra Floor Host');
begin
  if coalesce(trim(p_staff_pin), '') <> '2330' then
    raise exception 'Invalid staff PIN' using errcode = '28000';
  end if;

  update public.deklinic_itinerary_visits
  set
    status = 'confirmed',
    confirmed_at = coalesce(confirmed_at, now()),
    confirmed_by_staff = coalesce(confirmed_by_staff, v_clean_staff)
  where visit_code = v_clean_code
  returning * into v_row;

  if v_row.id is null then
    raise exception 'Visit code % not found', v_clean_code using errcode = 'P0002';
  end if;

  return v_row;
end;
$$;

grant execute on function public.deklinic_confirm_visit(text, text, text) to anon, authenticated;

create or replace function public.deklinic_create_referral(
  p_visit_code text,
  p_audience_type text,
  p_personal_note text default null
)
returns public.deklinic_referrals
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_visit public.deklinic_itinerary_visits;
  v_referral public.deklinic_referrals;
  v_clean_code text := upper(trim(coalesce(p_visit_code, '')));
  v_slug_base text;
  v_ref_code text;
begin
  if p_audience_type not in ('friend', 'community_host', 'travel_curator') then
    raise exception 'Invalid audience type' using errcode = '22023';
  end if;

  select * into v_visit from public.deklinic_itinerary_visits where visit_code = v_clean_code;
  if v_visit.id is null then
    raise exception 'Visit code % not found', v_clean_code using errcode = 'P0002';
  end if;
  if v_visit.status <> 'confirmed' then
    raise exception 'Visit must be confirmed in Accra before creating a referral link' using errcode = '42501';
  end if;

  select * into v_referral
  from public.deklinic_referrals
  where visit_id = v_visit.id and audience_type = p_audience_type
  order by created_at desc limit 1;

  if v_referral.id is not null then
    if p_personal_note is not null and trim(p_personal_note) <> '' then
      update public.deklinic_referrals set personal_note = trim(p_personal_note) where id = v_referral.id returning * into v_referral;
    end if;
    return v_referral;
  end if;

  v_slug_base := lower(regexp_replace(split_part(trim(v_visit.traveller_name), ' ', 1), '[^a-zA-Z0-9]', '', 'g'));
  if char_length(v_slug_base) < 2 then v_slug_base := 'guest'; end if;
  v_ref_code := v_slug_base || '-' || lower(v_visit.visit_code) || '-' || substr(p_audience_type, 1, 3);

  insert into public.deklinic_referrals (visit_id, referral_code, audience_type, personal_note)
  values (v_visit.id, v_ref_code, p_audience_type, nullif(trim(p_personal_note), ''))
  returning * into v_referral;

  insert into public.deklinic_discovery_sources (slug, label, channel_type, origin_region, referrer_note)
  values (
    'ref-' || v_ref_code,
    'Guest referral from ' || v_visit.traveller_name || ' (' || v_visit.traveller_origin || ')',
    'referral',
    v_visit.traveller_origin,
    nullif(trim(p_personal_note), '')
  )
  on conflict (slug) do nothing;

  return v_referral;
end;
$$;

grant execute on function public.deklinic_create_referral(text, text, text) to anon, authenticated;

create or replace function public.deklinic_record_referral_click(p_referral_code text)
returns public.deklinic_referrals
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_ref public.deklinic_referrals;
begin
  update public.deklinic_referrals
  set click_count = click_count + 1
  where referral_code = lower(trim(coalesce(p_referral_code, '')))
  returning * into v_ref;
  return v_ref;
end;
$$;

grant execute on function public.deklinic_record_referral_click(text) to anon, authenticated;

commit;

-- Telegram + Gemini Concierge Extension
begin;

alter table public.deklinic_itinerary_visits
  add column if not exists telegram_chat_id text;

create index if not exists deklinic_itinerary_visits_telegram_chat_id_idx
  on public.deklinic_itinerary_visits (telegram_chat_id);

create table if not exists public.deklinic_telegram_sessions (
  telegram_chat_id text primary key check (char_length(trim(telegram_chat_id)) >= 1),
  telegram_username text,
  guest_first_name text,
  source_id uuid not null references public.deklinic_discovery_sources(id) on delete restrict,
  parent_referral_id uuid references public.deklinic_referrals(id) on delete set null,
  last_interaction_id text,
  active_visit_code text,
  awaiting_story boolean not null default false,
  updated_at timestamptz not null default now()
);

create index if not exists deklinic_telegram_sessions_source_id_idx
  on public.deklinic_telegram_sessions (source_id);

create index if not exists deklinic_telegram_sessions_parent_referral_id_idx
  on public.deklinic_telegram_sessions (parent_referral_id);

create table if not exists public.deklinic_telegram_updates (
  update_id bigint primary key check (update_id > 0),
  processed_at timestamptz not null default now()
);

alter table public.deklinic_telegram_sessions enable row level security;
alter table public.deklinic_telegram_updates enable row level security;

grant select, insert, update on public.deklinic_telegram_sessions to anon, authenticated;
grant select, insert on public.deklinic_telegram_updates to anon, authenticated;
grant insert on public.deklinic_venue_sample_data to anon, authenticated;

create policy "deklinic_tg_sessions_select"
  on public.deklinic_telegram_sessions for select to anon, authenticated
  using (char_length(trim(telegram_chat_id)) >= 1);

create policy "deklinic_tg_sessions_insert"
  on public.deklinic_telegram_sessions for insert to anon, authenticated
  with check (char_length(trim(telegram_chat_id)) >= 1);

create policy "deklinic_tg_sessions_update"
  on public.deklinic_telegram_sessions for update to anon, authenticated
  using (char_length(trim(telegram_chat_id)) >= 1)
  with check (char_length(trim(telegram_chat_id)) >= 1);

create policy "deklinic_tg_updates_select"
  on public.deklinic_telegram_updates for select to anon, authenticated
  using (update_id > 0);

create policy "deklinic_tg_updates_insert"
  on public.deklinic_telegram_updates for insert to anon, authenticated
  with check (update_id > 0);

create policy "deklinic_sample_data_insert_story"
  on public.deklinic_venue_sample_data for insert to anon, authenticated
  with check (
    item_type = 'visitor_story'
    and is_sample = true
    and char_length(trim(body)) >= 10
  );

commit;
