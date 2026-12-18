-- Run once in the dedicated game's Supabase SQL Editor. Safe to re-apply.
begin;
create schema if not exists rb_private;
revoke all on schema rb_private from public, anon, authenticated;
create table if not exists rb_private.bands (
  owner uuid primary key references auth.users(id) on delete cascade,
  nickname text not null check (nickname collate "C" ~ '^[가-힣A-Za-z0-9]{2,10}$'),
  level integer not null, members integer not null, stage integer not null,
  fans bigint not null, power integer not null, concerts bigint not null, jam integer not null,
  updated timestamptz not null default now()
);
create unique index if not exists rb_name on rb_private.bands (lower(nickname collate "C"));
alter table rb_private.bands enable row level security;
revoke all on rb_private.bands from public, anon, authenticated;

create or replace function rb_private.player() returns uuid language plpgsql stable
set search_path = '' as $$
begin
  if auth.uid() is null or (auth.jwt()->'app_metadata'->>'provider') is distinct from 'kakao' then
    raise exception 'login_required';
  end if;
  return auth.uid();
end;
$$;

create or replace function public.rb_submit(p_name text, p_xp bigint, p_members integer, p_amp integer,
  p_equipped integer[], p_shows integer[], p_scores integer[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  who uuid := rb_private.player();
  lvl int; skill int; max_skill int; n bigint := 0; audience bigint := 0; best int := 0; total int := 0;
begin
  if p_name is null or p_name collate "C" !~ '^[가-힣A-Za-z0-9]{2,10}$' then raise exception 'bad_name'; end if;
  if (p_xp between 0 and 1000000000000 and p_members between 1 and 6 and p_amp between 0 and 5
      and array_dims(p_equipped) = '[1:6]' and array_dims(p_shows) = '[1:5]'
      and array_dims(p_scores) = '[1:12]') is not true then raise exception 'bad_record'; end if;
  lvl := floor((sqrt(9 + 0.8 * p_xp) - 1)/2);
  skill := ((10 * lvl + (array[0,15,45,90,145,220])[p_members]) * (100 + 5*p_amp))/100;
  -- Personal equipment can change after a show. Allow the best possible previous loadout.
  max_skill := skill + (array[0,40,80,80,80,120])[p_members];
  for i in 1..6 loop
    if (p_equipped[i] between -1 and 9) is not true or (i > p_members and p_equipped[i] <> -1)
      then raise exception 'bad_record'; end if;
    if (i in (2,6) and p_equipped[i] between 0 and 4) or (i = 3 and p_equipped[i] >= 5)
      then skill := skill + 8 * (1 + p_equipped[i] % 5); end if;
  end loop;
  for i in 1..5 loop
    if (p_shows[i] between 0 and 10000000) is not true then raise exception 'bad_record'; end if;
    if p_shows[i] > 0 then
      if best <> i-1 or p_members < (array[1,2,3,4,6])[i] or max_skill < (array[20,75,215,445,860])[i]
        then raise exception 'bad_record'; end if;
      best := i;
      n := n + p_shows[i];
      audience := audience + p_shows[i]::bigint * (array[5,25,120,750,5000])[i];
    end if;
  end loop;
  for i in 1..12 loop
    if (p_scores[i] between 0 and 100) is not true or
      (p_scores[i] > 0 and ((i-1)%6 >= p_members or (i>6 and audience < 1000)))
      then raise exception 'bad_record'; end if;
    total := total + p_scores[i];
  end loop;
  insert into rb_private.bands(owner,nickname,level,members,stage,fans,power,concerts,jam)
    values(who,p_name,lvl,p_members,best,audience,skill,n,total)
  on conflict(owner) do update set nickname=excluded.nickname, level=lvl, members=p_members,
    stage=best, fans=audience, power=skill, concerts=n, jam=total, updated=now();
  return '{"ok":true}'::jsonb;
exception when unique_violation then raise exception 'name_taken';
end;
$$;

create or replace function public.rb_leave() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  delete from rb_private.bands where owner=rb_private.player();
  return '{"ok":true}'::jsonb;
end;
$$;

create or replace function public.rb_board(p_sort text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare who uuid := rb_private.player(); result jsonb;
begin
  if p_sort is null or p_sort not in ('fans','power','jam') then raise exception 'bad_sort'; end if;
  with scores as (
    select nickname,level,members,stage,fans,power,concerts,jam,owner=who as mine,
      case p_sort when 'fans' then fans when 'power' then power else jam end as points
    from rb_private.bands
  ), ranked as (
    select *,rank() over(order by points desc) as place,
      row_number() over(order by points desc, nickname collate "C") as pos from scores
  ), me as (select * from ranked where mine)
  select jsonb_build_object(
    'total',count(*),
    'me',(select to_jsonb(me) from me),
    'gap',min(points - (select points from me)) filter(where points > (select points from me)),
    'leaders',coalesce(jsonb_agg(to_jsonb(r) order by pos) filter(where pos <= 30),'[]'::jsonb),
    'nearby',coalesce(jsonb_agg(to_jsonb(r) order by pos) filter(where abs(pos - (select pos from me)) <= 2),'[]'::jsonb)
  ) into result from ranked r;
  return result;
end;
$$;
revoke execute on function rb_private.player() from public, anon, authenticated;
revoke execute on function public.rb_submit(text,bigint,integer,integer,integer[],integer[],integer[]),
  public.rb_board(text), public.rb_leave() from public, anon;
grant execute on function public.rb_submit(text,bigint,integer,integer,integer[],integer[],integer[]),
  public.rb_board(text), public.rb_leave() to authenticated;
commit;
