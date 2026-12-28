begin;
-- Preserve existing drafts and distinguish concurrent practice topics.
alter table puntua_quiz_private.attempts add column focus_subject text, add column focus_block text;
create index learning_history_by_owner on puntua_quiz_private.attempts(user_id,completed_at desc)
  where completed_at is not null;

-- Share the existing eligibility rules between the catalog and the quiz.
create view puntua_quiz_private.path_bank as
  with mapping(component, area) as (
    values ('math','Matemáticas'), ('language','Lengua y Literatura'),
           ('social','Ciencias Sociales'), ('science','Ciencias Naturales')

  ), valid as (
    select q.*, r.component,
           count(*) over(partition by r.component, lower(btrim(q.pregunta))) as copies
    from public.preguntas q join mapping r on q.area = r.area
    where q.id > 0 and nullif(btrim(q.pregunta),'') is not null
      and (select count(distinct lower(btrim(v))) from unnest(array[q.opcion_a,q.opcion_b,q.opcion_c,q.opcion_d]) v where btrim(v)<>'') = 4
      and upper(btrim(q.respuesta_correcta)) in ('A','B','C','D')
      and nullif(btrim(q.imagen_url),'') is null
      and concat_ws(' ',q.pregunta,q.opcion_a,q.opcion_b,q.opcion_c,q.opcion_d) !~*
        '(siguiente|adjunt[ao]|mostrad[ao]|anterior|ilustrad[ao]|de (arriba|abajo))[^.?!]{0,50}(figura|imagen|gr[aá]fic[ao]|diagrama|tabla|esquema)|(figura|imagen|gr[aá]fic[ao]|diagrama|tabla|esquema)[^.?!]{0,50}(siguiente|adjunt[ao]|mostrad[ao]|anterior|ilustrad[ao]|de (arriba|abajo))|(observa|seg[uú]n|a partir de|en) (el|la) (figura|imagen|gr[aá]fic[ao]|diagrama|esquema)'

  )
  select * from valid where copies=1 and nivel_dificultad between 1 and 3;
revoke all on puntua_quiz_private.path_bank from public,anon,authenticated;

create function puntua_quiz_private.topic_scores()
returns table(component text, subject text, block text, available bigint, mastery numeric,
              attempts bigint, last_seen timestamptz)
language sql stable set search_path='' as $$
  with catalog as (
    select component, coalesce(materia,'') subject, coalesce(bloque,'') block, count(*) available
    from puntua_quiz_private.path_bank group by 1,2,3
  ), diagnostic as (
    select component_results scores from public.diagnostic_attempts
    where user_id=auth.uid() order by completed_at desc,id desc limit 1
  ), responses as (
    select a.id, a.completed_at, q->>'component' component, coalesce(q->>'subject','') subject,
      coalesce(q->>'block','') block, (a.answers->>(q->>'id')=q->>'correct')::int hit,
      case when a.completed_at > now()-interval '7 days' then 2.0
           when a.completed_at > now()-interval '30 days' then 1.0 else .35 end w
    from puntua_quiz_private.attempts a cross join lateral jsonb_array_elements(a.questions) q
    where a.user_id=auth.uid() and a.completed_at is not null and not (a.assistance ? (q->>'id'))
  ), stats as (
    select component,subject,block,sum(hit*w) hits,sum(w) n,count(distinct id) tries,max(completed_at) seen
    from responses group by 1,2,3
  ), priors as (
    select c.*, coalesce(s.tries,0) tries,s.seen,coalesce(s.hits,0) hits,coalesce(s.n,0) n,
      (2 + coalesce((d.scores->c.component->>'correct_answers')::numeric,1.5))/7 prior
    from catalog c left join stats s using(component,subject,block) left join diagnostic d on true
  ), pooled as (
    select *, (sum(hits) over area + 8*prior)/(sum(n) over area + 8) area_score
    from priors window area as (partition by component)
  ), subjects as (
    select *, (sum(hits) over course + 8*area_score)/(sum(n) over course + 8) course_score
    from pooled window course as (partition by component,subject)
  )
  select component,subject,block,available,round((hits+8*course_score)/(n+8),4),tries,seen from subjects
$$;
revoke all on function puntua_quiz_private.topic_scores() from public,anon,authenticated;

create function public.learning_path() returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'topics',coalesce((select jsonb_agg(jsonb_build_object('component',component,'subject',subject,
      'block',block,'available',available,'mastery',mastery,'attempts',attempts,'last',last_seen)
      order by component,subject,block) from puntua_quiz_private.topic_scores()),'[]'),
    'history',coalesce((select jsonb_agg(jsonb_build_object('id',id,'component',component,
      'subject',focus_subject,'block',focus_block,'completed',completed_at,
      'percentage',result->'percentage','sucres',coalesce(result->'progression'->'sucres','0'::jsonb))
      order by completed_at desc) from (select * from puntua_quiz_private.attempts
      where user_id=auth.uid() and completed_at is not null order by completed_at desc limit 12) h),'[]'))
$$;

create or replace function puntua_quiz_private.build_quiz(p_mode text,p_component text,p_subject text,p_block text)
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


  with requested(component,quota) as (
    select id,case when p_mode='general' then 3 else 12 end
    from unnest(array['math','language','social','science']) id where p_mode='general' or id=p_component
  ), recent as (
    select q->>'id' id,max(a.started_at) seen from (select started_at,questions from puntua_quiz_private.attempts
      where user_id=owner_id order by started_at desc limit 3) a, lateral jsonb_array_elements(a.questions) q group by 1
  ), pool as (
    select b.*,r.quota, recent.seen repeated,
      p_block is not null and s.subject=p_subject and s.block=p_block focused,
      case when s.attempts>=2 and s.mastery>=.78 then 3
           when s.mastery>=.55 and s.attempts>=1 then 2 else 1 end target
    from puntua_quiz_private.path_bank b join requested r using(component)
    join puntua_quiz_private.topic_scores() s on s.component=b.component
      and s.subject=coalesce(b.materia,'') and s.block=coalesce(b.bloque,'')
    left join recent on recent.id=b.id::text
  ), ranked as (
    select p.*,row_number() over(partition by component order by
      focused desc,abs(nivel_dificultad-target)>1,
      repeated is not null,abs(nivel_dificultad-target),repeated nulls first,random()) position from pool p
  ), selected as (
    select * from ranked where position<=quota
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

  insert into puntua_quiz_private.attempts(user_id,guest_token,mode,component,questions,focus_subject,focus_block)
  values(owner_id,case when owner_id is null then gen_random_uuid() end,p_mode,p_component,picked,p_subject,p_block)
  returning * into attempt;

  return jsonb_build_object('id',attempt.id,'guestToken',attempt.guest_token,
    'startedAt',attempt.started_at,'questions',(
      select jsonb_agg(q.value - 'correct' order by q.position)
      from jsonb_array_elements(attempt.questions) with ordinality q(value,position)
    ));
end;
$$;


revoke all on function puntua_quiz_private.build_quiz(text,text,text,text) from public,anon,authenticated;

create or replace function public.start_learning_quiz(p_mode text,p_component text)
returns jsonb language sql security definer set search_path='' as $$
  select puntua_quiz_private.build_quiz(p_mode,p_component,null,null)
$$;

create function public.resume_topic_quiz(p_mode text,p_component text,p_booster integer,p_subject text,p_block text) returns jsonb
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
    and focus_subject is not distinct from p_subject and focus_block is not distinct from p_block
    and progressive and completed_at is null and abandoned_at is null order by started_at desc limit 1;
  if found then return puntua_quiz_private.attempt_view(a); end if;
  if p_booster is null or p_booster not in(1,2,3) then raise exception 'Potenciador inválido'; end if;
  if p_booster>1 then
    perform 1 from puntua_quiz_private.wallets where user_id=u for update;
    update puntua_quiz_private.inventory set quantity=quantity-1 where user_id=u and item='xp_boost_'||p_booster and quantity>0;
    if not found then raise exception 'Potenciador agotado'; end if;
    update puntua_quiz_private.wallets set revision=revision+1 where user_id=u;
  end if;
  token:=(puntua_quiz_private.build_quiz(p_mode,p_component,p_subject,p_block)->>'id')::uuid;
  update puntua_quiz_private.attempts set progressive=true,booster=p_booster where id=token returning * into a;
  return puntua_quiz_private.attempt_view(a);
end $$;


create or replace function public.resume_learning_quiz(p_mode text,p_component text,p_booster integer)
returns jsonb language sql security definer set search_path='' as $$
  select public.resume_topic_quiz(p_mode,p_component,p_booster,null,null)
$$;
revoke all on function public.learning_path(), public.resume_topic_quiz(text,text,integer,text,text) from public,anon;
grant execute on function public.learning_path(), public.resume_topic_quiz(text,text,integer,text,text) to authenticated;
notify pgrst,'reload schema';
commit;
