begin;

alter table puntua_quiz_private.mission_settings alter column daily_count set default 3;
alter table puntua_quiz_private.mission_settings alter column weekly_count set default 3;
update puntua_quiz_private.mission_settings
set daily_count=case when daily_count=2 then 3 else daily_count end,
    weekly_count=case when weekly_count=2 then 3 else weekly_count end;
update puntua_quiz_private.mission_periods p set capacity=3
where p.capacity=2 and p.period=puntua_quiz_private.mission_period(now(),p.kind)
  and exists(select from puntua_quiz_private.mission_settings s
    where case p.kind when 'daily' then s.daily_count else s.weekly_count end=3);

-- Las entregas anteriores se reconocen únicamente por su registro en mission_rewards.
-- Una asignación histórica sin registro queda fuera de la reclamación automática.
alter table puntua_quiz_private.user_missions add column claim_required boolean not null default false;

create or replace function puntua_quiz_private.reward_mission(m puntua_quiz_private.user_missions, at_time timestamptz)
returns boolean language plpgsql set search_path='' as $$
begin
  update puntua_quiz_private.user_missions
    set state='completed',completed_at=at_time,claim_required=true
    where id=m.id and state='active' and progress >= (definition->>'goal')::int;
  return found;
end $$;

create or replace function public.learning_missions(p_auto_protect boolean default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  u uuid:=auth.uid();
  t timestamptz;
  day_key date;
  week_key date;
  ranks jsonb;
  available jsonb;
  s puntua_quiz_private.user_streaks;
  protectors integer;
  pending boolean;
  visible_days int;
  check_streak puntua_quiz_private.user_missions;
begin
  perform public.learning_wallet();
  perform 1 from puntua_quiz_private.wallets where user_id=u for update;
  t:=clock_timestamp();
  day_key:=puntua_quiz_private.mission_period(t,'daily');
  week_key:=puntua_quiz_private.mission_period(t,'weekly');
  insert into puntua_quiz_private.user_streaks(user_id) values(u) on conflict do nothing;
  if p_auto_protect is not null then
    update puntua_quiz_private.user_streaks set auto_protect=p_auto_protect where user_id=u;
  end if;
  select * into strict s from puntua_quiz_private.user_streaks where user_id=u;
  select coalesce((select quantity from puntua_quiz_private.inventory where user_id=u and item='streak_protection'),0) into protectors;
  pending:=coalesce(day_key-s.last_study=2 and s.auto_protect and protectors>0,false);
  visible_days:=case when day_key-s.last_study<=1 or pending then s.current_days else 0 end;
  ranks:=puntua_quiz_private.mission_ranks(u);
  available:=puntua_quiz_private.mission_availability(u,ranks);
  perform puntua_quiz_private.ensure_missions(u,t,ranks,available);
  select * into check_streak from puntua_quiz_private.user_missions where user_id=u and mission_id=27 and state='active';
  if found then
    update puntua_quiz_private.user_missions set progress=least(visible_days,(check_streak.definition->>'goal')::int) where id=check_streak.id;
    if visible_days>=(check_streak.definition->>'goal')::int and puntua_quiz_private.reward_mission(check_streak,t) then
      perform puntua_quiz_private.ensure_missions(u,t,ranks,available,true);
    end if;
  end if;
  return jsonb_build_object(
    'serverTime',t,'dailyEnds',(day_key+1)::timestamp at time zone 'America/Guayaquil',
    'weeklyEnds',(week_key+7)::timestamp at time zone 'America/Guayaquil',
    'streak',jsonb_build_object('current',visible_days,'best',s.best_days,'automatic',s.auto_protect,
      'pending',pending,'protectors',protectors,'lastStudy',s.last_study,
      'protectedDays',(select count(*) from puntua_quiz_private.study_days where user_id=u and protected),
      'protectedDates',coalesce((select jsonb_agg(day order by day desc) from puntua_quiz_private.study_days where user_id=u and protected),'[]')),
    'missions',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'kind',m.kind,'title',m.definition->>'title',
      'metric',m.definition->>'metric','goal',m.definition->'goal','reward',m.definition->'reward',
      'progress',m.progress,'components',m.components,'completed',m.state='completed','claimedAt',r.granted_at,'claimable',m.claim_required and r.assignment_id is null) order by m.kind,m.assigned_at,m.mission_id)
      from puntua_quiz_private.user_missions m left join puntua_quiz_private.mission_rewards r on r.assignment_id=m.id
      where m.user_id=u and m.state in ('active','completed')
      and ((m.kind='daily' and m.period=day_key) or (m.kind='weekly' and m.period=week_key) or (m.kind='special' and m.state='active'))),'[]'),
    'pendingRewards',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'kind',m.kind,'title',m.definition->>'title',
      'metric',m.definition->>'metric','goal',m.definition->'goal','reward',m.definition->'reward',
      'progress',m.progress,'components',m.components,'completed',true,'claimable',true,'claimedAt',null)
      order by m.completed_at,m.id)
      from puntua_quiz_private.user_missions m
      where m.user_id=u and m.state='completed' and m.claim_required
        and (m.kind='special' or (m.kind='daily' and m.period<>day_key) or (m.kind='weekly' and m.period<>week_key))
        and not exists(select from puntua_quiz_private.mission_rewards r where r.assignment_id=m.id)),'[]'),
    'lastSpecial',(select jsonb_build_object('title',definition->>'title','reward',definition->'reward')
      from puntua_quiz_private.user_missions where user_id=u and kind='special' and state='completed' order by completed_at desc limit 1),
    'specialRemaining',(select count(*) from puntua_quiz_private.mission_catalog c where c.kind='special' and
      not exists(select from puntua_quiz_private.user_missions m where m.user_id=u and m.mission_id=c.id and m.state='completed')),
    'chests',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'chest',e.chest) order by e.id)
      from puntua_quiz_private.chest_entitlements e where e.user_id=u and not exists(select from puntua_quiz_private.chest_purchases p where p.entitlement_id=e.id)),'[]'));
end $$;

create function public.claim_mission_reward(p_assignment uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  u uuid:=auth.uid();
  m puntua_quiz_private.user_missions;
  receipt puntua_quiz_private.mission_rewards;
  reward jsonb;
  n integer;
begin
  if u is null then raise exception using errcode='PT403',message='mission_not_available'; end if;
  -- Una misión pertenece a una cartera ya inicializada. Mismo orden de bloqueo que en la economía.
  perform 1 from puntua_quiz_private.wallets where user_id=u for update;
  select * into m from puntua_quiz_private.user_missions where id=p_assignment and user_id=u and state='completed';
  if not found then raise exception using errcode='PT403',message='mission_not_available'; end if;
  select * into receipt from puntua_quiz_private.mission_rewards where assignment_id=m.id;
  if not found then
    if not m.claim_required then raise exception using errcode='PT409',message='mission_requires_review'; end if;
    reward:=m.definition->'reward';
    n:=(reward->>'quantity')::integer;
    insert into puntua_quiz_private.mission_rewards(assignment_id,granted_at,reward)
      values(m.id,clock_timestamp(),reward) returning * into receipt;
    case reward->>'type'
    when 'sucres' then
      update puntua_quiz_private.wallets set balance=balance+n,revision=revision+1 where user_id=u;
    when 'item' then
      insert into puntua_quiz_private.inventory as i values(u,reward->>'item',n)
        on conflict(user_id,item) do update set quantity=i.quantity+excluded.quantity;
      update puntua_quiz_private.wallets set revision=revision+1 where user_id=u;
    when 'chest' then
      insert into puntua_quiz_private.chest_entitlements(assignment_id,user_id,ordinal,chest,rewards)
        select m.id,u,g,reward->>'item',case reward->>'item'
          when 'common' then puntua_quiz_private.draw_chest('common',3)
          when 'special' then puntua_quiz_private.draw_chest('special',5)
          when 'superior' then puntua_quiz_private.draw_chest('superior',7) end
        from generate_series(1,n) g;
    end case;
  end if;
  return jsonb_build_object('assignment',m.id,'claimedAt',receipt.granted_at,'transaction',receipt.transaction_id,
    'reward',receipt.reward,'wallet',public.learning_wallet(),'board',public.learning_missions(),
    'chests',coalesce((select jsonb_agg(e.id order by e.ordinal)
      from puntua_quiz_private.chest_entitlements e where e.assignment_id=m.id and e.chest<>'legend'
      and not exists(select from puntua_quiz_private.chest_purchases p where p.entitlement_id=e.id)),'[]'));
end $$;
revoke all on function public.claim_mission_reward(uuid) from public,anon,authenticated;
grant execute on function public.claim_mission_reward(uuid) to authenticated;
notify pgrst,'reload schema';
commit;
