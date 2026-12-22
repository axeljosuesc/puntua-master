begin;

-- Metadatos de revisión privados. No modifica el contrato de las RPC actuales.
create table puntua_quiz_private.question_sources (
  question_id bigint primary key references public.preguntas(id),
  source_key text not null unique,
  source_reference text not null,
  topic text not null,
  subtopic text not null,
  explanation text not null,
  review_reference text not null,
  reviewed_at timestamptz not null default now()
);
alter table puntua_quiz_private.question_sources enable row level security;
revoke all on puntua_quiz_private.question_sources from public, anon, authenticated;

create function puntua_quiz_private.bank_normalize(value text) returns text
language sql immutable set search_path = '' as $$
  select lower(regexp_replace(btrim(coalesce(value,'')), '[[:space:]]+', ' ', 'g'))
$$;

-- Exclusivamente preguntas de texto revisadas de los cuatro componentes activos.
-- Simula por defecto y serializa las escrituras para preservar ID y evitar carreras.
create function puntua_quiz_private.import_questions(batch jsonb, dry_run boolean default true) returns jsonb
language plpgsql set search_path = '' as $$
declare
  item jsonb;
  source text;
  area_name text;
  matched bigint;
  candidate bigint;
  status text;
  reason text;
  results jsonb := '[]';
  seen_prompts text[] := '{}';
  seen_sources text[] := '{}';
  fingerprint text;
  sequence_name text;
begin
  if jsonb_typeof(batch) is distinct from 'array' or jsonb_array_length(batch) > 500 then
    raise exception 'Lote inválido (máximo 500)';
  end if;
  if dry_run is null then raise exception 'Modo de simulación requerido'; end if;
  lock table public.preguntas in share row exclusive mode;
  sequence_name := pg_get_serial_sequence('public.preguntas', 'id');

  for item in select * from jsonb_array_elements(batch) loop
    source := item->>'sourceKey';
    area_name := item->>'area';
    matched := null;
    reason := null;
    status := 'pending';
    fingerprint := puntua_quiz_private.bank_normalize(item->>'prompt');

    if item->>'reviewStatus' is distinct from 'approved' then
      reason := 'academic_review';
    elsif coalesce(btrim(source),'') = '' or area_name is null
      or area_name not in ('Matemáticas','Lengua y Literatura','Ciencias Sociales','Ciencias Naturales')
      or coalesce(item->>'level','') not in ('1','2','3') or coalesce(item->>'correct','') not in ('A','B','C','D')
      or coalesce(btrim(item->>'topic'),'') = '' or coalesce(btrim(item->>'subtopic'),'') = ''
      or coalesce(btrim(item->>'sourceReference'),'') = '' or coalesce(btrim(item->>'reviewReference'),'') = ''
      or coalesce(btrim(item->>'explanation'),'') = ''
      or coalesce(item->'media','{}') <> '{}'::jsonb
      or coalesce(btrim(item->>'imageUrl'),'') <> '' then
      status := 'rejected'; reason := 'invalid_fields_or_media';
    elsif fingerprint = '' then
      status := 'rejected'; reason := 'missing_prompt';
    elsif exists(select 1 from unnest(array['A','B','C','D']) k where coalesce(btrim(item->>k),'') = '')
      or (select count(distinct puntua_quiz_private.bank_normalize(item->>k)) from unnest(array['A','B','C','D']) k) <> 4 then
      status := 'rejected'; reason := 'invalid_options';
    elsif fingerprint = any(seen_prompts) or source = any(seen_sources) then
      status := 'conflict'; reason := 'duplicate_in_batch';
    else
      select question_id into matched from puntua_quiz_private.question_sources where source_key = source;
      if found then
        if exists(select 1 from public.preguntas q join puntua_quiz_private.question_sources s on s.question_id = q.id
          where q.id = matched and q.area = area_name and q.pregunta = item->>'prompt'
          and array[q.opcion_a,q.opcion_b,q.opcion_c,q.opcion_d] is not distinct from array[item->>'A',item->>'B',item->>'C',item->>'D']
          and q.respuesta_correcta = item->>'correct' and q.nivel_dificultad = (item->>'level')::int
          and s.topic = item->>'topic' and s.subtopic = item->>'subtopic'
          and s.source_reference = item->>'sourceReference' and s.explanation = item->>'explanation'
          and s.review_reference = item->>'reviewReference')
        then status := 'existing'; else status := 'conflict'; reason := 'source_changed'; end if;
      else
        -- La coincidencia se busca en todos los componentes: la extracción
        -- original puede haber asignado un componente equivocado.
        select min(q.id) into matched from public.preguntas q
          where puntua_quiz_private.bank_normalize(q.pregunta) = fingerprint;
        if matched is not null then
          if exists(select 1 from public.preguntas q where q.id = matched and q.area = area_name
            and nullif(btrim(q.imagen_url),'') is null
            and (select array_agg(puntua_quiz_private.bank_normalize(v) order by puntua_quiz_private.bank_normalize(v)) from unnest(array[q.opcion_a,q.opcion_b,q.opcion_c,q.opcion_d]) v)
              = (select array_agg(puntua_quiz_private.bank_normalize(item->>k) order by puntua_quiz_private.bank_normalize(item->>k)) from unnest(array['A','B','C','D']) k)
            and puntua_quiz_private.bank_normalize(case upper(btrim(q.respuesta_correcta)) when 'A' then q.opcion_a when 'B' then q.opcion_b when 'C' then q.opcion_c when 'D' then q.opcion_d end)
              = puntua_quiz_private.bank_normalize(item->>(item->>'correct'))
            and q.nivel_dificultad = (item->>'level')::int)
          then status := 'existing'; else status := 'conflict'; reason := 'possible_duplicate'; end if;
        else
          status := case when dry_run then 'eligible' else 'inserted' end;
          seen_prompts := array_append(seen_prompts, fingerprint);
          seen_sources := array_append(seen_sources, source);
          if not dry_run then
            select coalesce(max(id),0)+1 into candidate from public.preguntas;
            insert into public.preguntas(id,area,materia,bloque,dificultad,nivel_dificultad,pregunta,opcion_a,opcion_b,opcion_c,opcion_d,respuesta_correcta,imagen_url)
              overriding system value
              values(candidate,area_name,item->>'topic',item->>'subtopic',
                case item->>'level' when '1' then 'Fácil' when '2' then 'Media' else 'Difícil' end,
                (item->>'level')::int,item->>'prompt',item->>'A',item->>'B',item->>'C',item->>'D',item->>'correct',null);
            insert into puntua_quiz_private.question_sources(question_id,source_key,source_reference,topic,subtopic,explanation,review_reference)
              values(candidate,source,item->>'sourceReference',item->>'topic',item->>'subtopic',item->>'explanation',item->>'reviewReference');
            matched := candidate;
          end if;
        end if;
      end if;
    end if;
    results := results || jsonb_build_array(jsonb_build_object('sourceKey',source,'status',status,'reason',reason,'id',matched));
  end loop;
  if not dry_run and sequence_name is not null and cardinality(seen_prompts) > 0 then
    perform setval(sequence_name::regclass, greatest((select max(id) from public.preguntas), nextval(sequence_name::regclass)), true);
  end if;
  return results;
end $$;

revoke all on function puntua_quiz_private.bank_normalize(text), puntua_quiz_private.import_questions(jsonb, boolean) from public, anon, authenticated;
notify pgrst, 'reload schema';
commit;
