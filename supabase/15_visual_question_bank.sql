
begin;

-- El banco solo se consulta mediante RPC. Corrige concesiones reintroducidas.
alter table public.preguntas enable row level security;
revoke all on public.preguntas from public,anon,authenticated;
revoke select (id,area,materia,bloque,dificultad,nivel_dificultad,pregunta,opcion_a,opcion_b,opcion_c,opcion_d,respuesta_correcta,imagen_url),
 insert (id,area,materia,bloque,dificultad,nivel_dificultad,pregunta,opcion_a,opcion_b,opcion_c,opcion_d,respuesta_correcta,imagen_url),
 update (id,area,materia,bloque,dificultad,nivel_dificultad,pregunta,opcion_a,opcion_b,opcion_c,opcion_d,respuesta_correcta,imagen_url),
 references (id,area,materia,bloque,dificultad,nivel_dificultad,pregunta,opcion_a,opcion_b,opcion_c,opcion_d,respuesta_correcta,imagen_url)
 on public.preguntas from public,anon,authenticated;

create table puntua_quiz_private.bank_settings (
 singleton boolean primary key default true check(singleton),
 visual_enabled boolean not null default true,
 abstract_enabled boolean not null default false,
 general_five boolean not null default false,
 check(not general_five or abstract_enabled)
);
insert into puntua_quiz_private.bank_settings default values;
alter table puntua_quiz_private.bank_settings enable row level security;
revoke all on puntua_quiz_private.bank_settings from public,anon,authenticated;

-- Solo filas revisadas académicamente y autorizadas para distribución.
create table puntua_quiz_private.question_sources (
 question_id bigint primary key references public.preguntas(id),
 source_key text not null unique,
 source_reference text not null,
 topic text not null,
 subtopic text not null,
 explanation text,
 review_reference text not null,
 reviewed_at timestamptz not null default now(),
 media jsonb not null default '{}'
);
alter table puntua_quiz_private.question_sources enable row level security;
revoke all on puntua_quiz_private.question_sources from public,anon,authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('puntua-question-media','puntua-question-media',true,8388608,array['image/png','image/jpeg','image/webp']);
-- La lectura pública es por URL de objeto. Las políticas restrictivas impiden
-- listar o escribir los objetos desde roles de cliente, incluso con reglas amplias.
create policy puntua_question_media_scope on storage.objects as restrictive for all to anon,authenticated
 using(bucket_id <> 'puntua-question-media') with check(bucket_id <> 'puntua-question-media');

alter table puntua_quiz_private.attempts drop constraint attempts_component_check;
alter table puntua_quiz_private.attempts add constraint attempts_component_check
 check(component in ('math','language','social','science','abstract'));
alter table puntua_quiz_private.attempts add column bank_version integer not null default 1 check(bank_version in (1,2));

create function puntua_quiz_private.valid_media(media jsonb) returns boolean
language plpgsql immutable set search_path='' as $$
declare entry record; asset jsonb;
begin
 if jsonb_typeof(media) is distinct from 'object' then return false; end if;
 for entry in select * from jsonb_each(media) loop
  if entry.key not in ('prompt','A','B','C','D') or jsonb_typeof(entry.value)<>'array' then return false; end if;
  if jsonb_array_length(entry.value) not between 1 and 12 then return false; end if;
  for asset in select * from jsonb_array_elements(entry.value) loop
   if jsonb_typeof(asset)<>'string' or (asset#>>'{}') !~ '^[a-f0-9]{64}[.](png|jpg|webp)$' then return false; end if;
  end loop;
 end loop;
 return true;
end $$;

create function puntua_quiz_private.bank_normalize(value text) returns text language sql immutable set search_path='' as $$
 select lower(regexp_replace(btrim(coalesce(value,'')),'[[:space:]]+',' ','g'))
$$;

create function puntua_quiz_private.bank_components() returns text[] language sql stable set search_path='' as $$
 select case when abstract_enabled then array['math','language','social','science','abstract']
 else array['math','language','social','science'] end from puntua_quiz_private.bank_settings
$$;

create function public.learning_bank_config() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('abstractEnabled',abstract_enabled,'generalFive',general_five)
 from puntua_quiz_private.bank_settings
$$;
revoke all on function public.learning_bank_config() from public,anon,authenticated;
grant execute on function public.learning_bank_config() to anon,authenticated;

-- Entrada administrativa. Una simulación es el modo predeterminado y no escribe.
create function puntua_quiz_private.import_questions(batch jsonb, dry_run boolean default true) returns jsonb
language plpgsql set search_path='' as $$
declare item jsonb; asset_media jsonb; source text; area_name text; matched bigint; candidate bigint;
 status text; reason text; results jsonb:='[]';
 seen_fingerprints text[]:='{}'; fingerprint text;
begin
 if jsonb_typeof(batch) is distinct from 'array' or jsonb_array_length(batch)>500 then raise exception 'Lote inválido (máximo 500)'; end if;
 if dry_run is null then raise exception 'Modo de simulación requerido'; end if;
 lock table public.preguntas in share row exclusive mode;
 for item in select * from jsonb_array_elements(batch) loop
  source:=item->>'sourceKey'; area_name:=item->>'area'; asset_media:=coalesce(item->'media','{}');
  matched:=null; reason:=null; status:='pending';
  fingerprint:=jsonb_build_array(area_name,puntua_quiz_private.bank_normalize(item->>'prompt'),asset_media)::text;
  if item->>'reviewStatus' is distinct from 'approved' then reason:='academic_review';
  elsif source is null or btrim(source)='' or area_name is null or area_name not in ('Matemáticas','Lengua y Literatura','Ciencias Sociales','Ciencias Naturales','Razonamiento Abstracto')
    or coalesce(item->>'level','') not in ('1','2','3') or coalesce(item->>'correct','') not in ('A','B','C','D')
    or coalesce(btrim(item->>'topic'),'')='' or coalesce(btrim(item->>'subtopic'),'')=''
    or coalesce(btrim(item->>'sourceReference'),'')='' or coalesce(btrim(item->>'reviewReference'),'')=''
    or not puntua_quiz_private.valid_media(asset_media) then status:='rejected'; reason:='invalid_fields';
  elsif coalesce(btrim(item->>'prompt'),'')='' and not asset_media?'prompt' then status:='rejected'; reason:='missing_prompt';
  elsif exists(select 1 from unnest(array['A','B','C','D']) k where coalesce(btrim(item->>k),'')='' and not asset_media?k)
    or (select count(distinct jsonb_build_array(puntua_quiz_private.bank_normalize(item->>k),coalesce(asset_media->k,'[]'))) from unnest(array['A','B','C','D']) k)<>4
    then status:='rejected'; reason:='invalid_options';
  else
   select question_id into matched from puntua_quiz_private.question_sources where source_key=source;
   if found then
    if exists(select from public.preguntas q join puntua_quiz_private.question_sources s on s.question_id=q.id
      where q.id=matched and q.area=area_name and q.pregunta is not distinct from coalesce(item->>'prompt','')
      and array[q.opcion_a,q.opcion_b,q.opcion_c,q.opcion_d] is not distinct from
       array[coalesce(item->>'A',''),coalesce(item->>'B',''),coalesce(item->>'C',''),coalesce(item->>'D','')]
      and q.respuesta_correcta=item->>'correct' and q.nivel_dificultad=(item->>'level')::int
      and s.media=asset_media and s.topic=item->>'topic' and s.subtopic=item->>'subtopic')
     then status:='existing'; else status:='conflict'; reason:='source_changed'; end if;
   else
    -- La coincidencia de enunciado existente se conserva para revisión, incluida una alternativa reordenada.
    select min(q.id) into matched from public.preguntas q left join puntua_quiz_private.question_sources s on s.question_id=q.id
    where q.area=area_name and puntua_quiz_private.bank_normalize(q.pregunta)=puntua_quiz_private.bank_normalize(item->>'prompt')
      and coalesce(s.media,'{}')=asset_media;
    if matched is not null then
     if asset_media='{}' and exists(select from public.preguntas q where q.id=matched
       and (select array_agg(puntua_quiz_private.bank_normalize(v) order by puntua_quiz_private.bank_normalize(v)) from unnest(array[q.opcion_a,q.opcion_b,q.opcion_c,q.opcion_d]) v)=
           (select array_agg(puntua_quiz_private.bank_normalize(item->>k) order by puntua_quiz_private.bank_normalize(item->>k)) from unnest(array['A','B','C','D']) k)
       and puntua_quiz_private.bank_normalize(case upper(btrim(q.respuesta_correcta)) when 'A' then q.opcion_a when 'B' then q.opcion_b when 'C' then q.opcion_c when 'D' then q.opcion_d end)=
           puntua_quiz_private.bank_normalize(item->>(item->>'correct'))
       and q.nivel_dificultad=(item->>'level')::int)
     then status:='existing'; else status:='conflict'; reason:='possible_duplicate'; end if;
    elsif fingerprint=any(seen_fingerprints) then status:='conflict'; reason:='duplicate_prompt_in_batch';
    elsif exists(select from jsonb_each(asset_media) part cross join lateral jsonb_array_elements_text(part.value) path
       where not exists(select from storage.objects o where o.bucket_id='puntua-question-media' and o.name=path))
      then status:='pending'; reason:='media_not_uploaded';
    elsif exists(select from jsonb_array_elements(results) r where r->>'sourceKey'=source)
      then status:='conflict'; reason:='duplicate_in_batch';
    else
     status:=case when dry_run then 'eligible' else 'inserted' end;
     seen_fingerprints:=array_append(seen_fingerprints,fingerprint);
     if not dry_run then
      select coalesce(max(id),0)+1 into candidate from public.preguntas;
      insert into public.preguntas(id,area,materia,bloque,dificultad,nivel_dificultad,pregunta,opcion_a,opcion_b,opcion_c,opcion_d,respuesta_correcta,imagen_url)
       values(candidate,area_name,item->>'topic',item->>'subtopic',
       case item->>'level' when '1' then 'Fácil' when '2' then 'Media' else 'Difícil' end,(item->>'level')::int,
       coalesce(item->>'prompt',''),coalesce(item->>'A',''),coalesce(item->>'B',''),coalesce(item->>'C',''),coalesce(item->>'D',''),item->>'correct',
       case when asset_media<>'{}' then 'bank-media' end);
      insert into puntua_quiz_private.question_sources(question_id,source_key,source_reference,topic,subtopic,explanation,review_reference,media)
       values(candidate,source,item->>'sourceReference',item->>'topic',item->>'subtopic',item->>'explanation',item->>'reviewReference',asset_media);
      matched:=candidate;
     end if;
    end if;
   end if;
  end if;
  results:=results||jsonb_build_array(jsonb_build_object('sourceKey',source,'status',status,'reason',reason,'id',matched));
 end loop;
 return results;
end $$;

-- El rol administrador puede activar Abstracto solo con doce preguntas revisadas
-- de nivel inicial. La opción de quince preguntas es independiente.
create function puntua_quiz_private.configure_bank(enable_visual boolean,enable_abstract boolean,enable_general_five boolean) returns void
language plpgsql set search_path='' as $$
begin
 if enable_abstract and (select count(*) from public.preguntas q join puntua_quiz_private.question_sources s on s.question_id=q.id
   where q.area='Razonamiento Abstracto' and q.nivel_dificultad=1 and s.media<>'{}')<12 then
  raise exception 'Abstracto requiere doce preguntas visuales revisadas de nivel inicial';
 end if;
 if enable_abstract and not enable_visual then raise exception 'Abstracto requiere recursos visuales activos'; end if;
 update puntua_quiz_private.bank_settings set visual_enabled=enable_visual,abstract_enabled=enable_abstract,general_five=enable_general_five;
 update puntua_quiz_private.mission_catalog set enabled=enable_abstract where id in(6,18,26);
end $$;

revoke all on function puntua_quiz_private.valid_media(jsonb),puntua_quiz_private.bank_normalize(text),puntua_quiz_private.bank_components(),puntua_quiz_private.import_questions(jsonb,boolean),puntua_quiz_private.configure_bank(boolean,boolean,boolean) from public,anon,authenticated;


create or replace function public.start_learning_quiz_v2(p_mode text, p_component text)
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
     or (p_mode <> 'general' and (p_component is null or not (p_component=any(puntua_quiz_private.bank_components())))) then
    raise exception using errcode = '22023', message = 'Invalid quiz mode or component';
  end if;

  with mapping(component, area) as (
    values ('math','Matemáticas'), ('language','Lengua y Literatura'),
           ('social','Ciencias Sociales'), ('science','Ciencias Naturales'), ('abstract','Razonamiento Abstracto')
  ), requested as (
    select m.*, case when p_mode = 'general' then 3 else 12 end quota
    from mapping m cross join puntua_quiz_private.bank_settings cfg where (p_mode = 'general' and (m.component<>'abstract' or cfg.general_five)) or m.component=p_component
  ), valid as (
    select q.*, r.component, r.quota, coalesce(s.media,'{}') media,
      count(*) over(partition by r.component,lower(btrim(q.pregunta)),coalesce(s.media,'{}')) copies
    from public.preguntas q join requested r on q.area=r.area
    left join puntua_quiz_private.question_sources s on s.question_id=q.id
    cross join puntua_quiz_private.bank_settings cfg
    where q.id>0 and q.nivel_dificultad between 1 and 3 and upper(btrim(q.respuesta_correcta)) in ('A','B','C','D')
      and ((s.question_id is not null and (cfg.visual_enabled or s.media='{}')) or (s.question_id is null and q.id > 0 and nullif(btrim(q.pregunta),'') is not null
      and (select count(distinct lower(btrim(v))) from unnest(array[q.opcion_a,q.opcion_b,q.opcion_c,q.opcion_d]) v where btrim(v)<>'') = 4
      and upper(btrim(q.respuesta_correcta)) in ('A','B','C','D')
      and nullif(btrim(q.imagen_url),'') is null
      and concat_ws(' ',q.pregunta,q.opcion_a,q.opcion_b,q.opcion_c,q.opcion_d) !~*
        '(siguiente|adjunt[ao]|mostrad[ao]|anterior|ilustrad[ao]|de (arriba|abajo))[^.?!]{0,50}(figura|imagen|gr[aá]fic[ao]|diagrama|tabla|esquema)|(figura|imagen|gr[aá]fic[ao]|diagrama|tabla|esquema)[^.?!]{0,50}(siguiente|adjunt[ao]|mostrad[ao]|anterior|ilustrad[ao]|de (arriba|abajo))|(observa|seg[uú]n|a partir de|en) (el|la) (figura|imagen|gr[aá]fic[ao]|diagrama|esquema)'))
      and (r.component<>'abstract' or (s.question_id is not null and s.media<>'{}'))
  ), weighted as (
    select v.*, case v.nivel_dificultad when 1 then w.weights[1] when 2 then w.weights[2] when 3 then w.weights[3] end weight,
      coalesce(bp.correct::numeric/nullif(bp.total,0),0.5) mastery,
      exists(select from (select a.questions from puntua_quiz_private.attempts a where a.user_id=owner_id order by started_at desc limit 3) recent
        where recent.questions @> jsonb_build_array(jsonb_build_object('id',v.id::text))) repeated
    from valid v left join puntua_quiz_private.component_progress cp on cp.user_id=owner_id and cp.component=v.component
    left join puntua_quiz_private.block_progress bp on bp.user_id=owner_id and bp.component=v.component and bp.block=v.bloque
    cross join lateral (select case when cp.xp>=10000 then array[10,30,60] when cp.xp>=7500 then array[15,45,40]
      when cp.xp>=5000 then array[25,50,25] when cp.xp>=2500 then array[50,50,0] when cp.xp>=1000 then array[75,25,0]
      else array[100,0,0] end weights) w
    where copies=1
  ), candidates as (
    select w.*, row_number() over(partition by component,nivel_dificultad order by repeated,random()+0.5*mastery) difficulty_position
    from weighted w where weight>0
  ), ranked as (
    select c.*, row_number() over(partition by component order by (difficulty_position-0.5)/weight,random()) position
    from candidates c
  ), selected as (
    select * from ranked where position <= quota
  )
  select (select string_agg(r.component, ',' order by r.component) from requested r
          where (select count(*) from selected s where s.component = r.component) < r.quota),
    (select jsonb_agg(jsonb_build_object(
      'id',s.id::text, 'component',s.component, 'subject',s.materia, 'block',s.bloque,
      'difficulty',s.dificultad, 'level',s.nivel_dificultad, 'imageUrl',null,'images',coalesce(s.media->'prompt','[]'),
      'prompt',s.pregunta, 'options',(
        select jsonb_agg(jsonb_build_object('id',o.id,'text',coalesce(o.body,''),'images',coalesce(s.media->o.id,'[]')) order by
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

  insert into puntua_quiz_private.attempts(user_id,guest_token,mode,component,questions,bank_version)
  values(owner_id,case when owner_id is null then gen_random_uuid() end,p_mode,p_component,picked,2)
  returning * into attempt;

  return jsonb_build_object('id',attempt.id,'guestToken',attempt.guest_token,
    'startedAt',attempt.started_at,'questions',(
      select jsonb_agg(q.value - 'correct' order by q.position)
      from jsonb_array_elements(attempt.questions) with ordinality q(value,position)
    ));
end;
$$;


create or replace function public.resume_learning_quiz(p_mode text,p_component text,p_booster integer) returns jsonb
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
    and bank_version=1 and progressive and completed_at is null and abandoned_at is null order by started_at desc limit 1;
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


create function public.resume_learning_quiz_v2(p_mode text,p_component text,p_booster integer) returns jsonb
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
  token:=(public.start_learning_quiz_v2(p_mode,p_component)->>'id')::uuid;
  update puntua_quiz_private.attempts set progressive=true,booster=p_booster where id=token returning * into a;
  return puntua_quiz_private.attempt_view(a);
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

  if (select count(*) from jsonb_object_keys(p_answers)) <> jsonb_array_length(attempt.questions) or exists (
    select from jsonb_array_elements(attempt.questions) q
    where coalesce(p_answers->>(q->>'id'),'') not in ('A','B','C','D')
  ) then
    raise exception using errcode = '22023', message = 'The attempt requires all valid answers';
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
    'correct',sum(correct),'incorrect',sum(total)-sum(correct),'total',sum(total),
    'percentage',round(sum(correct)*100.0/sum(total)),
    'durationSeconds',greatest(0,floor(extract(epoch from finished - attempt.started_at))),
    'components',jsonb_agg(jsonb_build_object('component',component,'total',total,'correct',correct,
      'percentage',round(correct*100.0/total)) order by component)
  ) into outcome from totals;

  update puntua_quiz_private.attempts
  set completed_at = finished, answers = p_answers, result = outcome where id = attempt.id returning result into outcome;

  return outcome;
end;
$$;


create or replace function puntua_quiz_private.mission_ranks(u uuid, previous jsonb default '{}')
returns jsonb language sql stable set search_path='' as $$
 with levels as (
   select c, puntua_quiz_private.rank_level(coalesce((previous->c->>0)::bigint,p.xp,0)) level
   from unnest(puntua_quiz_private.bank_components()) c
   left join puntua_quiz_private.component_progress p on p.user_id=u and p.component=c
 )
 select jsonb_object_agg(c,level)||jsonb_build_object('general',round(avg(level))) from levels
$$;


create or replace function puntua_quiz_private.mission_availability(u uuid, ranks jsonb) returns jsonb
language sql stable set search_path='' as $$
 with mapping(component,area) as (values ('math','Matemáticas'),('language','Lengua y Literatura'),
    ('social','Ciencias Sociales'),('science','Ciencias Naturales'),('abstract','Razonamiento Abstracto')),
 requested as (select m.*,12 quota from mapping m where m.component=any(puntua_quiz_private.bank_components())),
 valid as (
    select q.*, r.component, r.quota, coalesce(s.media,'{}') media,
      count(*) over(partition by r.component,lower(btrim(q.pregunta)),coalesce(s.media,'{}')) copies
    from public.preguntas q join requested r on q.area=r.area
    left join puntua_quiz_private.question_sources s on s.question_id=q.id
    cross join puntua_quiz_private.bank_settings cfg
    where q.id>0 and q.nivel_dificultad between 1 and 3 and upper(btrim(q.respuesta_correcta)) in ('A','B','C','D')
      and ((s.question_id is not null and (cfg.visual_enabled or s.media='{}')) or (s.question_id is null and q.id > 0 and nullif(btrim(q.pregunta),'') is not null
      and (select count(distinct lower(btrim(v))) from unnest(array[q.opcion_a,q.opcion_b,q.opcion_c,q.opcion_d]) v where btrim(v)<>'') = 4
      and upper(btrim(q.respuesta_correcta)) in ('A','B','C','D')
      and nullif(btrim(q.imagen_url),'') is null
      and concat_ws(' ',q.pregunta,q.opcion_a,q.opcion_b,q.opcion_c,q.opcion_d) !~*
        '(siguiente|adjunt[ao]|mostrad[ao]|anterior|ilustrad[ao]|de (arriba|abajo))[^.?!]{0,50}(figura|imagen|gr[aá]fic[ao]|diagrama|tabla|esquema)|(figura|imagen|gr[aá]fic[ao]|diagrama|tabla|esquema)[^.?!]{0,50}(siguiente|adjunt[ao]|mostrad[ao]|anterior|ilustrad[ao]|de (arriba|abajo))|(observa|seg[uú]n|a partir de|en) (el|la) (figura|imagen|gr[aá]fic[ao]|diagrama|esquema)'))
      and (r.component<>'abstract' or (s.question_id is not null and s.media<>'{}'))
 ), counts as (
   select r.component,count(v.component) available from requested r left join valid v
     on v.component=r.component and v.copies=1 and v.nivel_dificultad between 1 and
     case when (ranks->>r.component)::int>=4 then 3 when (ranks->>r.component)::int>=2 then 2 else 1 end
   group by r.component
 ), specialty as (
   select case knowledge_area when 'matematicas' then 'math' when 'lengua_literatura' then 'language'
     when 'ciencias_sociales' then 'social' when 'ciencias_naturales' then 'science' when 'razonamiento_abstracto' then 'abstract' end component
   from public.profiles where id=u
 ), diagnostic as (
   select component_results from public.diagnostic_attempts where user_id=u order by completed_at desc,id desc limit 1
 ), weakness as (
   select c from unnest(array['math','language','social','science','abstract']) with ordinality x(c,pos)
   left join puntua_quiz_private.component_progress p on p.user_id=u and p.component=c
   left join lateral (select (component_results->c->>'percentage')::int pct from diagnostic) d on true
   where p.total>0 or d.pct is not null
   order by puntua_quiz_private.rank_level(coalesce(p.xp,0)),coalesce(100*p.correct::numeric/nullif(p.total,0),d.pct),pos limit 1
 )
 select jsonb_build_object(
   'counts',(select jsonb_object_agg(component,available) from counts),
   'general',(select bool_and(available>=3) from counts cross join puntua_quiz_private.bank_settings cfg where component<>'abstract' or cfg.general_five),
   'specialty',(select c.component from counts c join specialty s using(component) where c.available>=12),
   'weakness',(select component from counts join weakness on component=c where available>=12))
$$;



revoke all on function public.start_learning_quiz_v2(text,text),public.resume_learning_quiz_v2(text,text,integer) from public,anon,authenticated;
grant execute on function public.start_learning_quiz_v2(text,text) to anon,authenticated;
grant execute on function public.resume_learning_quiz_v2(text,text,integer) to authenticated;
notify pgrst,'reload schema';
commit;
