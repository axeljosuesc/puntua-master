begin;

create function puntua_quiz_private.attempt_view(a puntua_quiz_private.attempts) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('id',a.id,'startedAt',a.started_at,'guestToken',null,'answers',a.draft,
   'assistance',a.assistance,'booster',a.booster,'questions',(select jsonb_agg(q-'correct' order by pos)
   from jsonb_array_elements(a.questions) with ordinality items(q,pos)))
$$;

create function puntua_quiz_private.release_attempt(p_id uuid) returns void language plpgsql set search_path='' as $$
declare a puntua_quiz_private.attempts;
begin
  update puntua_quiz_private.attempts set abandoned_at=now()
    where id=p_id and user_id=auth.uid() and completed_at is null and abandoned_at is null returning * into a;
  if found and a.booster>1 then
    perform 1 from puntua_quiz_private.wallets where user_id=a.user_id for update;
    update puntua_quiz_private.inventory set quantity=quantity+1 where user_id=a.user_id and item='xp_boost_'||a.booster;
    update puntua_quiz_private.wallets set revision=revision+1 where user_id=a.user_id;
  end if;
end $$;

create function public.resume_learning_quiz(p_mode text,p_component text,p_booster integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); a puntua_quiz_private.attempts; token uuid;
begin
  perform public.learning_wallet();
  perform pg_advisory_xact_lock(hashtextextended(u::text,0));
  for token in select id from puntua_quiz_private.attempts where user_id=u and progressive and completed_at is null
    and abandoned_at is null and started_at<now()-interval '7 days' order by id loop
    perform puntua_quiz_private.release_attempt(token);
  end loop;
  select * into a from puntua_quiz_private.attempts where user_id=u and mode=p_mode and component is not distinct from p_component
    and progressive and completed_at is null and abandoned_at is null order by started_at desc limit 1;
  if found then return puntua_quiz_private.attempt_view(a); end if;
  if p_booster is null or p_booster not in(1,2,3) then raise exception 'Potenciador inválido'; end if;
  if p_booster>1 then
    perform 1 from puntua_quiz_private.wallets where user_id=u for update;
    update puntua_quiz_private.inventory set quantity=quantity-1 where user_id=u and item='xp_boost_'||p_booster and quantity>0;
    if not found then raise exception 'Potenciador agotado'; end if;
    update puntua_quiz_private.wallets set revision=revision+1 where user_id=u;
  end if;
  token:=(public.start_learning_quiz(p_mode,p_component)->>'id')::uuid;
  update puntua_quiz_private.attempts set progressive=true,booster=p_booster where id=token returning * into a;
  return puntua_quiz_private.attempt_view(a);
end $$;

create function public.learning_quiz_step(p_id uuid,p_question text,p_action text,p_option text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a puntua_quiz_private.attempts; q jsonb; aid jsonb; hidden jsonb; position integer;
begin
  select * into a from puntua_quiz_private.attempts where id=p_id and user_id=auth.uid()
    and completed_at is null and abandoned_at is null and progressive and started_at>=now()-interval '7 days' for update;
  if not found then raise exception 'Intento no disponible'; end if;
  aid:=a.assistance->p_question;
  if (p_action='answer' and a.draft->>p_question=p_option) or (p_action=aid->>'item') then
    return puntua_quiz_private.attempt_view(a);
  end if;
  select count(*) into position from jsonb_object_keys(a.draft);
  q:=a.questions->position;
  if q is null or (q->>'id') is distinct from p_question then raise exception 'Pregunta fuera de orden'; end if;
  if p_action='answer' then
    if p_option is null or p_option not in ('A','B','C','D') or coalesce((aid->'hidden')?p_option,false) then raise exception 'Alternativa inválida'; end if;
    a.draft:=a.draft||jsonb_build_object(p_question,p_option);
  elsif p_action in ('skip_question','fifty_fifty') and aid is null then
    perform 1 from puntua_quiz_private.wallets where user_id=a.user_id for update;
    update puntua_quiz_private.inventory set quantity=quantity-1 where user_id=a.user_id and item=p_action and quantity>0;
    if not found then raise exception 'Artículo agotado'; end if;
    update puntua_quiz_private.wallets set revision=revision+1 where user_id=a.user_id;
    if p_action='skip_question' then a.draft:=a.draft||jsonb_build_object(p_question,q->>'correct');
    else
      select jsonb_agg(id) into hidden from (select id from unnest(array['A','B','C','D']) id
        where id<>q->>'correct' order by random() limit 2) candidates;
    end if;
    a.assistance:=a.assistance||jsonb_build_object(p_question,jsonb_build_object('item',p_action,'hidden',coalesce(hidden,'[]')));
  else raise exception 'Acción no disponible'; end if;
  update puntua_quiz_private.attempts set draft=a.draft,assistance=a.assistance where id=a.id returning * into a;
  return puntua_quiz_private.attempt_view(a);
end $$;
create function public.abandon_learning_quiz(p_id uuid) returns void language sql security definer set search_path='' as $$
 select puntua_quiz_private.release_attempt(p_id)
$$;

create function puntua_quiz_private.check_draft() returns trigger language plpgsql set search_path='' as $$
begin
  if new.progressive and new.user_id is not null and old.completed_at is null and new.completed_at is not null and
    (new.answers is distinct from old.draft or old.started_at<now()-interval '7 days' or old.abandoned_at is not null) then
    raise exception 'El intento debe estar vigente y contener doce respuestas confirmadas';
  end if;
  return new;
end $$;
create trigger check_draft before update of completed_at on puntua_quiz_private.attempts for each row execute function puntua_quiz_private.check_draft();
revoke all on function public.resume_learning_quiz(text,text,integer),public.learning_quiz_step(uuid,text,text,text),public.abandon_learning_quiz(uuid),
 puntua_quiz_private.attempt_view(puntua_quiz_private.attempts),puntua_quiz_private.release_attempt(uuid),puntua_quiz_private.check_draft() from public,anon,authenticated;
grant execute on function public.resume_learning_quiz(text,text,integer),public.learning_quiz_step(uuid,text,text,text),public.abandon_learning_quiz(uuid) to authenticated;
notify pgrst,'reload schema';
commit;
