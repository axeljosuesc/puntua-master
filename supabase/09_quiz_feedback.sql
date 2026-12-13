begin;

alter table puntua_quiz_private.attempts add column feedback_enabled boolean not null default false;

create function public.confirm_learning_answer(p_id uuid, p_guest_token uuid, p_question text, p_action text, p_option text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  a puntua_quiz_private.attempts;
  q jsonb;
  response jsonb;
  u uuid := auth.uid();
begin
  select * into a from puntua_quiz_private.attempts
  where id=p_id and ((u is not null and user_id=u and progressive)
    or (u is null and user_id is null and guest_token=p_guest_token))
    and abandoned_at is null and ((completed_at is null and started_at>=now()-interval '7 days')
      or (completed_at is not null and p_action='restore' and feedback_enabled))
  for update;
  if not found then raise exception 'Intento no disponible'; end if;

  if p_action <> 'restore' then
    if u is not null then
      perform public.learning_quiz_step(p_id,p_question,p_action,p_option);
    else
      if p_action is distinct from 'answer' or p_option is null or p_option not in ('A','B','C','D') then
        raise exception 'Acción no disponible';
      end if;
      if (a.draft->>p_question) is distinct from p_option then
        q:=a.questions->(select count(*)::integer from jsonb_object_keys(a.draft));
        if q is null or (q->>'id') is distinct from p_question then raise exception 'Pregunta fuera de orden'; end if;
        update puntua_quiz_private.attempts set draft=draft||jsonb_build_object(p_question,p_option) where id=p_id;
      end if;
    end if;
    update puntua_quiz_private.attempts set feedback_enabled=true where id=p_id returning * into a;
  end if;

  if p_action='restore' then
    q:=a.questions->((select count(*)::integer from jsonb_object_keys(a.draft))-1);
  else
    select value into q from jsonb_array_elements(a.questions) where value->>'id'=p_question;
  end if;
  response:=puntua_quiz_private.attempt_view(a)||jsonb_build_object('guestToken',a.guest_token);
  if a.draft?(q->>'id') then
    response:=response||jsonb_build_object('feedback',jsonb_build_object('question',q->>'id','correct',q->>'correct'));
  end if;
  return response;
end $$;

create function puntua_quiz_private.check_confirmed_answers() returns trigger language plpgsql set search_path='' as $$
begin
  if old.feedback_enabled and new.answers is distinct from old.draft then
    raise exception 'Las respuestas confirmadas no se pueden cambiar';
  end if;
  return new;
end $$;
create trigger check_confirmed_answers before update of completed_at on puntua_quiz_private.attempts
for each row when (old.completed_at is null and new.completed_at is not null)
execute function puntua_quiz_private.check_confirmed_answers();

revoke all on function public.confirm_learning_answer(uuid,uuid,text,text,text),
  puntua_quiz_private.check_confirmed_answers() from public, anon, authenticated;
grant execute on function public.confirm_learning_answer(uuid,uuid,text,text,text) to anon, authenticated;
notify pgrst,'reload schema';
commit;
