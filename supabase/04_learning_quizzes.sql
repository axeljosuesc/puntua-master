-- Revisar con el equipo antes de aplicar. La app consume las RPC, no la tabla.
begin;

create schema puntua_quiz_private;
revoke all on schema puntua_quiz_private from public, anon, authenticated;

create table puntua_quiz_private.attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  guest_token uuid unique,
  mode text not null check (mode in ('general','specialty','weakness')),
  component text check (component in ('math','language','social','science')),
  started_at timestamptz not null default clock_timestamp(),
  completed_at timestamptz,
  questions jsonb not null,
  answers jsonb,
  result jsonb,
  check ((user_id is null) <> (guest_token is null)),
  check ((mode = 'general') = (component is null)),
  check ((completed_at is null and answers is null and result is null)
      or (completed_at is not null and answers is not null and result is not null))
);
alter table puntua_quiz_private.attempts enable row level security;
revoke all on table puntua_quiz_private.attempts from public, anon, authenticated;
create index on puntua_quiz_private.attempts (user_id) where user_id is not null;

-- Mantiene la política existente, pero solo las funciones de abajo acceden al banco.
-- También elimina privilegios de columna explícitos, si los hubiera.
revoke all on table public.preguntas from public, anon, authenticated;
revoke select (id,area,materia,bloque,dificultad,nivel_dificultad,pregunta,opcion_a,opcion_b,opcion_c,opcion_d,respuesta_correcta,imagen_url),
       insert (id,area,materia,bloque,dificultad,nivel_dificultad,pregunta,opcion_a,opcion_b,opcion_c,opcion_d,respuesta_correcta,imagen_url),
       update (id,area,materia,bloque,dificultad,nivel_dificultad,pregunta,opcion_a,opcion_b,opcion_c,opcion_d,respuesta_correcta,imagen_url),
       references (id,area,materia,bloque,dificultad,nivel_dificultad,pregunta,opcion_a,opcion_b,opcion_c,opcion_d,respuesta_correcta,imagen_url)
  on table public.preguntas from public, anon, authenticated;

create function public.start_learning_quiz(p_mode text, p_component text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  attempt puntua_quiz_private.attempts;
  picked jsonb;
  missing text;
begin
  if p_mode is null or p_mode not in ('general','specialty','weakness')
     or (p_mode = 'general' and p_component is not null)
     or (p_mode <> 'general' and (p_component is null or p_component not in ('math','language','social','science'))) then
    raise exception using errcode = '22023', message = 'Invalid quiz mode or component';
  end if;

  with mapping(component, area) as (
    values ('math','Matemáticas'), ('language','Lengua y Literatura'),
           ('social','Ciencias Sociales'), ('science','Ciencias Naturales')
  ), requested as (
    select m.*, case when p_mode = 'general' then 3 else 12 end quota
    from mapping m where p_mode = 'general' or m.component = p_component
  ), valid as (
    select q.*, r.component, r.quota,
           count(*) over(partition by r.component, lower(btrim(q.pregunta))) as copies
    from public.preguntas q join requested r on q.area = r.area
    where q.id > 0 and nullif(btrim(q.pregunta),'') is not null
      and (select count(distinct lower(btrim(v))) from unnest(array[q.opcion_a,q.opcion_b,q.opcion_c,q.opcion_d]) v where btrim(v)<>'') = 4
      and upper(btrim(q.respuesta_correcta)) in ('A','B','C','D')
      and nullif(btrim(q.imagen_url),'') is null
      and concat_ws(' ',q.pregunta,q.opcion_a,q.opcion_b,q.opcion_c,q.opcion_d) !~*
        '(siguiente|adjunt[ao]|mostrad[ao]|anterior|ilustrad[ao]|de (arriba|abajo))[^.?!]{0,50}(figura|imagen|gr[aá]fic[ao]|diagrama|tabla|esquema)|(figura|imagen|gr[aá]fic[ao]|diagrama|tabla|esquema)[^.?!]{0,50}(siguiente|adjunt[ao]|mostrad[ao]|anterior|ilustrad[ao]|de (arriba|abajo))|(observa|seg[uú]n|a partir de|en) (el|la) (figura|imagen|gr[aá]fic[ao]|diagrama|esquema)'
  ), ranked as (
    select v.*, row_number() over(partition by component order by random()) as position
    from valid v where copies = 1
  ), selected as (
    select * from ranked where position <= quota
  )
  select (select string_agg(r.component, ',' order by r.component) from requested r
          where (select count(*) from selected s where s.component = r.component) < r.quota),
    (select jsonb_agg(jsonb_build_object(
      'id',s.id::text, 'component',s.component, 'subject',s.materia, 'block',s.bloque,
      'difficulty',s.dificultad, 'level',s.nivel_dificultad, 'imageUrl',s.imagen_url,
      'prompt',s.pregunta, 'options',(
        select jsonb_agg(jsonb_build_object('id',o.id,'text',o.body) order by
          case when concat_ws(' ',s.pregunta,s.opcion_a,s.opcion_b,s.opcion_c,s.opcion_d) ~*
            '(todas?|todos?|ningun[ao]s?|amb[ao]s)[^.?!]{0,28}(anteriores|precedentes|siguientes|de arriba|de abajo)|((opci[oó]n|alternativa|respuesta)[[:space:]]+[A-D]\M)|(\m[A-D][[:space:]]*(y|o|,|/)[[:space:]]*[A-D]\M)'
            then ascii(o.id)::double precision else random() end)
        from (values ('A',s.opcion_a),('B',s.opcion_b),('C',s.opcion_c),('D',s.opcion_d)) o(id,body)
      ), 'correct',upper(btrim(s.respuesta_correcta))
    ) order by random()) from selected s)
  into missing, picked;

  if missing is not null then
    raise exception using errcode = 'PT422', message = 'insufficient_questions', detail = missing;
  end if;

  insert into puntua_quiz_private.attempts(user_id,guest_token,mode,component,questions)
  values(owner_id,case when owner_id is null then gen_random_uuid() end,p_mode,p_component,picked)
  returning * into attempt;

  return jsonb_build_object('id',attempt.id,'guestToken',attempt.guest_token,
    'startedAt',attempt.started_at,'questions',(
      select jsonb_agg(q.value - 'correct' order by q.position)
      from jsonb_array_elements(attempt.questions) with ordinality q(value,position)
    ));
end;
$$;

create function public.finish_learning_quiz(p_attempt uuid, p_guest_token uuid, p_answers jsonb)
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
  set completed_at = finished, answers = p_answers, result = outcome where id = attempt.id;

  return outcome;
end;
$$;

revoke all on function public.start_learning_quiz(text,text) from public, anon, authenticated;
revoke all on function public.finish_learning_quiz(uuid,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.start_learning_quiz(text,text) to anon, authenticated;
grant execute on function public.finish_learning_quiz(uuid,uuid,jsonb) to anon, authenticated;

notify pgrst, 'reload schema';
commit;
