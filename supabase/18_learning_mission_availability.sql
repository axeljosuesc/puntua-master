begin;
-- Preserve the mission contract and rank-based prizes. Only quiz availability changes.
create or replace function puntua_quiz_private.mission_availability(u uuid, ranks jsonb) returns jsonb
language sql stable set search_path='' as $$
 with counts as (
   select c.component,count(b.component) available
   from unnest(array['math','language','social','science']) c(component)
   left join puntua_quiz_private.path_bank b using(component)
   group by c.component
 ), specialty as (
   select case knowledge_area when 'matematicas' then 'math' when 'lengua_literatura' then 'language'
     when 'ciencias_sociales' then 'social' when 'ciencias_naturales' then 'science' end component
   from public.profiles where id=u
 ), diagnostic as (
   select component_results from public.diagnostic_attempts where user_id=u order by completed_at desc,id desc limit 1
 ), weakness as (
   select c from unnest(array['math','language','social','science']) with ordinality x(c,pos)
   left join puntua_quiz_private.component_progress p on p.user_id=u and p.component=c
   left join lateral (select (component_results->c->>'percentage')::int pct from diagnostic) d on true
   where p.total>0 or d.pct is not null
   order by (100*coalesce(p.correct,0)::numeric+4*coalesce(d.pct,50))/(coalesce(p.total,0)+4),pos limit 1
 )
 select jsonb_build_object(
   'counts',(select jsonb_object_agg(component,available) from counts),
   'general',(select bool_and(available>=3) from counts),
   'specialty',(select c.component from counts c join specialty s using(component) where c.available>=12),
   'weakness',(select component from counts join weakness on component=c where available>=12))
$$;

commit;
