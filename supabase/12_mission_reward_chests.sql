begin;

create function puntua_quiz_private.deposit_chest_items(u uuid,rewards text[]) returns void
language sql set search_path='' as $$
  insert into puntua_quiz_private.inventory as i
    select u,item,count(*)::int from unnest(rewards) item group by item
    on conflict(user_id,item) do update set quantity=i.quantity+excluded.quantity
$$;

create or replace function public.buy_learning_chest(p_chest text,p_revision bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  u uuid := auth.uid();
  wallet puntua_quiz_private.wallets;
  price integer;
  amount integer;
  rewards text[];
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
  rewards:=puntua_quiz_private.draw_chest(p_chest,amount);
  perform puntua_quiz_private.deposit_chest_items(u,rewards);
  update puntua_quiz_private.wallets set balance=balance-price, revision=revision+1 where user_id=u;
  insert into puntua_quiz_private.chest_purchases(user_id,revision,chest,price,rewards)
    values(u,wallet.revision+1,p_chest,price,rewards);
  return public.learning_wallet();
end $$;


create or replace function public.finish_learning_quiz(p_attempt uuid, p_guest_token uuid, p_answers jsonb)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  attempt puntua_quiz_private.attempts;
  finished timestamptz;
  outcome jsonb;
begin
  select * into attempt from puntua_quiz_private.attempts a
  where a.id = p_attempt and (
    (owner_id is not null and a.user_id = owner_id)
    or (owner_id is null and a.user_id is null and a.guest_token = p_guest_token)
  ) for update;
  if not found then
    raise exception using errcode = 'PT403', message = 'attempt_not_available';
  end if;

  if attempt.completed_at is not null then
    if attempt.answers is distinct from p_answers then
      raise exception using errcode = 'PT409', message = 'attempt_already_completed';
    end if;
    return attempt.result;
  end if;

  if jsonb_typeof(p_answers) is distinct from 'object' then
    raise exception using errcode = '22023', message = 'Invalid answers';
  end if;

  if (select count(*) from jsonb_object_keys(p_answers)) <> 12 or exists (
    select from jsonb_array_elements(attempt.questions) q
    where coalesce(p_answers->>(q->>'id'),'') not in ('A','B','C','D')
  ) then
    raise exception using errcode = '22023', message = 'The attempt requires 12 valid answers';
  end if;

  if attempt.progressive and owner_id is not null then
    perform public.learning_wallet();
    perform 1 from puntua_quiz_private.wallets where user_id=owner_id for update;
  end if;
  finished := clock_timestamp();
  with responses as (
    select q->>'id' question_id, q->>'component' component, q->>'correct' correct,
           p_answers->>(q->>'id') = q->>'correct' as correct_answer
    from jsonb_array_elements(attempt.questions) q
  ), totals as (
    select component,count(*) total,count(*) filter (where correct_answer) correct
    from responses group by component
  )
  select jsonb_build_object('completedAt',finished,
    'correctOptions',(select jsonb_object_agg(question_id,correct) from responses),
    'correct',sum(correct),'incorrect',12-sum(correct),'total',12,
    'percentage',round(sum(correct)*100.0/12),
    'durationSeconds',greatest(0,floor(extract(epoch from finished - attempt.started_at))),
    'components',jsonb_agg(jsonb_build_object('component',component,'total',total,'correct',correct,
      'percentage',round(correct*100.0/total)) order by component)
  ) into outcome from totals;

  update puntua_quiz_private.attempts
  set completed_at = finished, answers = p_answers, result = outcome where id = attempt.id returning result into outcome;

  return outcome;
end;
$$;

create function public.open_mission_chest(p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  u uuid:=auth.uid();
  entitlement puntua_quiz_private.chest_entitlements;
  next_revision bigint;
  rewards text[];
begin
  perform public.learning_wallet();
  perform 1 from puntua_quiz_private.wallets where user_id=u for update;
  select * into entitlement from puntua_quiz_private.chest_entitlements where id=p_id and user_id=u;
  if not found then raise exception 'Cofre no disponible'; end if;
  if exists(select from puntua_quiz_private.chest_purchases where entitlement_id=p_id) then
    return public.learning_wallet();
  end if;
  if exists(select from puntua_quiz_private.chest_purchases where user_id=u and opened_at is null) then
    raise exception 'Retoma la apertura pendiente';
  end if;
  rewards:=entitlement.rewards;
  if rewards is null then raise exception 'El Cofre Leyenda estará disponible próximamente'; end if;
  perform puntua_quiz_private.deposit_chest_items(u,rewards);
  update puntua_quiz_private.wallets set revision=revision+1 where user_id=u returning revision into next_revision;
  insert into puntua_quiz_private.chest_purchases(user_id,revision,chest,price,rewards,entitlement_id)
    values(u,next_revision,entitlement.chest,0,rewards,p_id);
  return public.learning_wallet();
end $$;

revoke all on function public.open_mission_chest(uuid),puntua_quiz_private.deposit_chest_items(uuid,text[]) from public,anon,authenticated;
grant execute on function public.open_mission_chest(uuid) to authenticated;
notify pgrst,'reload schema';
commit;
