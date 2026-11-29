-- Run after 01_profiles.sql. A complete diagnostic is stored atomically.
create table if not exists public.diagnostic_attempts (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  started_at timestamptz not null,
  completed_at timestamptz not null,
  prior_knowledge jsonb not null,
  answers jsonb not null,
  total_questions integer not null check (total_questions = 15),
  total_score integer not null check (total_score between 0 and 15),
  incorrect_answers integer generated always as (total_questions - total_score) stored,
  percentage integer not null,
  rank text not null,
  component_results jsonb not null,
  recommendations jsonb not null,
  primary key (user_id, id),
  check (completed_at >= started_at)
);

alter table public.diagnostic_attempts enable row level security;
revoke all on public.diagnostic_attempts from public, anon, authenticated;
grant select on public.diagnostic_attempts to authenticated;
drop policy if exists diagnostic_attempt_select_own on public.diagnostic_attempts;
create policy diagnostic_attempt_select_own on public.diagnostic_attempts
  for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.diagnostic_rank(pct integer)
returns text language sql immutable set search_path = '' as $$
  select case when pct >= 100 then 'Sobresaliente'
    when pct >= 85 then 'Destacado' when pct >= 70 then 'Candidato'
    when pct >= 55 then 'Competidor' when pct >= 35 then 'Aspirante' else 'Postulante' end
$$;

create or replace function public.submit_diagnostic(
  attempt_id text, started_at timestamptz, finished_at timestamptz, prior jsonb, answers jsonb
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  student uuid := auth.uid();
  component_sizes constant jsonb := '{"math":9,"language":5,"social":15,"science":25,"abstract":8}';
  answer_key constant jsonb := '[{"id":1,"component":"math","correct":"D"},{"id":2,"component":"science","correct":"C"},{"id":3,"component":"math","correct":"D"},{"id":4,"component":"science","correct":"A"},{"id":5,"component":"abstract","correct":"C"},{"id":6,"component":"language","correct":"D"},{"id":7,"component":"social","correct":"D"},{"id":8,"component":"social","correct":"A"},{"id":9,"component":"language","correct":"C"},{"id":10,"component":"abstract","correct":"D"},{"id":11,"component":"science","correct":"A"},{"id":12,"component":"abstract","correct":"C"},{"id":13,"component":"social","correct":"C"},{"id":14,"component":"language","correct":"C"},{"id":15,"component":"math","correct":"D"}]';
  component text;
  selected_topics jsonb;
  topic_count integer;
  prior_snapshot jsonb := '{}'::jsonb;
  answer_snapshot jsonb;
  component_summary jsonb;
  recommendations jsonb;
  score integer;
  pct integer;
begin
  if student is null then raise exception 'Authentication required'; end if;
  if attempt_id is null or attempt_id !~ '^[a-z0-9-]{12,80}$'
    or started_at is null or finished_at is null or finished_at < started_at then
    raise exception 'Invalid attempt metadata';
  end if;
  if prior is null or jsonb_typeof(prior) <> 'object'
    or answers is null or jsonb_typeof(answers) <> 'object' then
    raise exception 'Invalid diagnostic payload';
  end if;
  if (select count(*) from jsonb_each(answers)) <> 15 or exists (
    select 1 from jsonb_each(answers) as a(key, value)
    where a.key !~ '^([1-9]|1[0-5])$' or a.value not in ('"A"', '"B"', '"C"', '"D"')
  ) then raise exception 'Expected exactly one valid answer to each question'; end if;
  if exists (select 1 from jsonb_object_keys(prior) as k(id) where not component_sizes ? k.id) then
    raise exception 'Unknown component';
  end if;

  for component, topic_count in select key, value::integer from jsonb_each(component_sizes) loop
    selected_topics := coalesce(prior -> component, '[]'::jsonb);
    if jsonb_typeof(selected_topics) <> 'array' then raise exception 'Invalid topic list'; end if;
    if exists (
      select 1 from jsonb_array_elements_text(selected_topics) as t(id)
      where t.id is null or t.id not in (select component || '-' || n from generate_series(1, topic_count) as n)
    ) or (select count(distinct t.id) from jsonb_array_elements_text(selected_topics) as t(id)) <> jsonb_array_length(selected_topics) then
      raise exception 'Invalid topic selection';
    end if;
    prior_snapshot := prior_snapshot || jsonb_build_object(component, jsonb_build_object(
      'topics', selected_topics, 'selected_all', jsonb_array_length(selected_topics) = topic_count));
  end loop;

  select count(*) filter (where q.correct = answers ->> q.id::text),
    jsonb_agg(jsonb_build_object('question_id', q.id, 'component_id', q.component,
      'selected_option_id', answers ->> q.id::text, 'correct_option_id', q.correct,
      'is_correct', q.correct = answers ->> q.id::text) order by q.id)
  into score, answer_snapshot
  from jsonb_to_recordset(answer_key) as q(id integer, component text, correct text);

  with totals as (
    select q.component, count(*) filter (where q.correct = answers ->> q.id::text) as correct,
      round(100.0 * count(*) filter (where q.correct = answers ->> q.id::text) / count(*))::integer as pct,
      jsonb_array_length(prior_snapshot -> q.component -> 'topics') > 0 as selected
    from jsonb_to_recordset(answer_key) as q(id integer, component text, correct text)
    group by q.component
  )
  select jsonb_object_agg(t.component, jsonb_build_object('correct_answers', t.correct,
      'total_questions', 3, 'percentage', t.pct, 'rank', public.diagnostic_rank(t.pct))),
    coalesce(jsonb_agg(jsonb_build_object('component_id', t.component, 'reason', case
      when t.selected and t.correct < 3 then 'Dificultad indicada y aciertos por reforzar.'
      when t.selected then 'Dificultad indicada en la autoevaluación.'
      else 'Conviene practicar por el resultado del diagnóstico.' end)
      order by t.correct, t.selected desc, array_position(array['math','language','social','science','abstract'], t.component))
      filter (where t.correct < 3 or t.selected), '[]'::jsonb)
  into component_summary, recommendations
  from totals as t;

  pct := round(100.0 * score / 15);
  insert into public.diagnostic_attempts (
    user_id, id, started_at, completed_at, prior_knowledge, answers, total_questions,
    total_score, percentage, rank, component_results, recommendations
  ) values (
    student, attempt_id, submit_diagnostic.started_at, finished_at, prior_snapshot, answer_snapshot, 15,
    score, pct, public.diagnostic_rank(pct), component_summary, recommendations
  ) on conflict (user_id, id) do nothing;
end;
$$;

revoke all on function public.submit_diagnostic(text, timestamptz, timestamptz, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.submit_diagnostic(text, timestamptz, timestamptz, jsonb, jsonb) to authenticated;

