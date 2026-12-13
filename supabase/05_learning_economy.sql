begin;

create table puntua_quiz_private.wallets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  balance bigint not null default 1000 check (balance >= 0),
  revision bigint not null default 0 check (revision >= 0)
);
create table puntua_quiz_private.inventory (
  user_id uuid references puntua_quiz_private.wallets on delete cascade,
  item text check (item in ('fifty_fifty','skip_question','streak_protection','xp_boost_2','xp_boost_3')),
  quantity integer not null check (quantity >= 0),
  primary key (user_id,item)
);
create table puntua_quiz_private.chest_purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references puntua_quiz_private.wallets on delete cascade,
  revision bigint not null,
  chest text not null check (chest in ('common','special','superior')),
  price integer not null check (price in (150,250,500)),
  rewards text[] not null,
  purchased_at timestamptz not null default now(),
  opened_at timestamptz,
  unique(user_id,revision)
);
create unique index one_pending_chest_per_account on puntua_quiz_private.chest_purchases(user_id) where opened_at is null;
alter table puntua_quiz_private.wallets enable row level security;
alter table puntua_quiz_private.inventory enable row level security;
alter table puntua_quiz_private.chest_purchases enable row level security;
revoke all on puntua_quiz_private.wallets,puntua_quiz_private.inventory,puntua_quiz_private.chest_purchases from public,anon,authenticated;

create function public.learning_wallet() returns jsonb language plpgsql security definer set search_path='' as $$
declare
  u uuid := auth.uid();
begin
  if u is null then raise exception 'Se requiere una cuenta'; end if;
  insert into puntua_quiz_private.wallets(user_id) values(u) on conflict do nothing;
  return (select jsonb_build_object('balance',w.balance,'revision',w.revision,
    'inventory',(select jsonb_object_agg(i,coalesce(s.quantity,0)) from
       unnest(array['fifty_fifty','skip_question','streak_protection','xp_boost_2','xp_boost_3']) i
       left join puntua_quiz_private.inventory s on s.user_id=u and s.item=i),
    'pending',(select jsonb_build_object('id',p.id,'chest',p.chest,'rewards',p.rewards)
       from puntua_quiz_private.chest_purchases p where p.user_id=u and p.opened_at is null))
    from puntua_quiz_private.wallets w where w.user_id=u);
end $$;

create function public.buy_learning_chest(p_chest text,p_revision bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  u uuid := auth.uid();
  wallet puntua_quiz_private.wallets;
  price integer;
  amount integer;
  ticket integer;
  item text;
  rewards text[] := '{}';
begin
  perform public.learning_wallet();
  select * into strict wallet from puntua_quiz_private.wallets where user_id=u for update;
  if p_revision is distinct from wallet.revision then return public.learning_wallet(); end if;
  if exists(select from puntua_quiz_private.chest_purchases where user_id=u and opened_at is null) then
    return public.learning_wallet();
  end if;
  case p_chest when 'common' then price:=150; amount:=3;
    when 'special' then price:=250; amount:=5;
    when 'superior' then price:=500; amount:=7;
    else raise exception 'Cofre desconocido'; end case;
  if wallet.balance < price then raise exception 'No tienes suficientes Sucres'; end if;
  for n in 1..amount loop
    ticket:=floor(random()*1000);
    item:=case p_chest
      when 'common' then case when ticket<475 then 'fifty_fifty' when ticket<525 then 'skip_question' else 'streak_protection' end
      when 'special' then case when ticket<250 then 'fifty_fifty' when ticket<500 then 'skip_question' when ticket<750 then 'streak_protection' else 'xp_boost_2' end
      when 'superior' then case when ticket<332 then 'fifty_fifty' when ticket<664 then 'skip_question' when ticket<996 then 'xp_boost_2' else 'xp_boost_3' end
    end;
    rewards:=array_append(rewards,item);
    insert into puntua_quiz_private.inventory as s values(u,item,1)
      on conflict on constraint inventory_pkey do update set quantity=s.quantity+1;
  end loop;
  update puntua_quiz_private.wallets set balance=balance-price, revision=revision+1 where user_id=u;
  insert into puntua_quiz_private.chest_purchases(user_id,revision,chest,price,rewards)
    values(u,wallet.revision+1,p_chest,price,rewards);
  return public.learning_wallet();
end $$;

create function public.open_learning_chest(p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
  perform public.learning_wallet();
  perform 1 from puntua_quiz_private.wallets where user_id=u for update;
  update puntua_quiz_private.chest_purchases set opened_at=now() where user_id=u and id=p_id and opened_at is null;
  if found then update puntua_quiz_private.wallets set revision=revision+1 where user_id=u; end if;
  return public.learning_wallet();
end $$;

revoke all on function public.learning_wallet(),public.buy_learning_chest(text,bigint),public.open_learning_chest(uuid) from public,anon,authenticated;
grant execute on function public.learning_wallet(),public.buy_learning_chest(text,bigint),public.open_learning_chest(uuid) to authenticated;
notify pgrst,'reload schema';
commit;
