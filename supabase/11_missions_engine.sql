begin;

create function puntua_quiz_private.rank_level(xp bigint) returns integer language sql immutable set search_path='' as $$
 select case when xp>=10000 then 6 when xp>=7500 then 5 when xp>=5000 then 4 when xp>=2500 then 3 when xp>=1000 then 2 else 1 end
$$;

create function puntua_quiz_private.mission_period(t timestamptz, kind text) returns date language sql stable set search_path='' as $$
 select case kind when 'daily' then (t at time zone 'America/Guayaquil')::date
   when 'weekly' then date_trunc('week',t at time zone 'America/Guayaquil')::date else 'infinity'::date end
$$;

create function puntua_quiz_private.mission_ranks(u uuid, previous jsonb default '{}')
returns jsonb language sql stable set search_path='' as $$
 with levels as (
   select c, puntua_quiz_private.rank_level(coalesce((previous->c->>0)::bigint,p.xp,0)) level
   from unnest(array['math','language','social','science']) c
   left join puntua_quiz_private.component_progress p on p.user_id=u and p.component=c
 )
 select jsonb_object_agg(c,level)||jsonb_build_object('general',round(avg(level))) from levels
$$;

create function puntua_quiz_private.mission_availability(u uuid, ranks jsonb) returns jsonb
language sql stable set search_path='' as $$
 with mapping(component,area) as (values ('math','Matemáticas'),('language','Lengua y Literatura'),
    ('social','Ciencias Sociales'),('science','Ciencias Naturales')),
 valid as (
   select r.component,q.nivel_dificultad,count(*) over(partition by r.component,lower(btrim(q.pregunta))) copies
   from public.preguntas q join mapping r on q.area=r.area
   where q.id > 0 and nullif(btrim(q.pregunta),'') is not null
      and (select count(distinct lower(btrim(v))) from unnest(array[q.opcion_a,q.opcion_b,q.opcion_c,q.opcion_d]) v where btrim(v)<>'') = 4
      and upper(btrim(q.respuesta_correcta)) in ('A','B','C','D')
      and nullif(btrim(q.imagen_url),'') is null
      and concat_ws(' ',q.pregunta,q.opcion_a,q.opcion_b,q.opcion_c,q.opcion_d) !~*
        '(siguiente|adjunt[ao]|mostrad[ao]|anterior|ilustrad[ao]|de (arriba|abajo))[^.?!]{0,50}(figura|imagen|gr[aá]fic[ao]|diagrama|tabla|esquema)|(figura|imagen|gr[aá]fic[ao]|diagrama|tabla|esquema)[^.?!]{0,50}(siguiente|adjunt[ao]|mostrad[ao]|anterior|ilustrad[ao]|de (arriba|abajo))|(observa|seg[uú]n|a partir de|en) (el|la) (figura|imagen|gr[aá]fic[ao]|diagrama|esquema)'
 ), counts as (
   select r.component,count(v.component) available from mapping r left join valid v
     on v.component=r.component and v.copies=1 and v.nivel_dificultad between 1 and
     case when (ranks->>r.component)::int>=4 then 3 when (ranks->>r.component)::int>=2 then 2 else 1 end
   group by r.component
 ), specialty as (
   select case knowledge_area when 'matematicas' then 'math' when 'lengua_literatura' then 'language'
     when 'ciencias_sociales' then 'social' when 'ciencias_naturales' then 'science' end component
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
   'general',(select bool_and(available>=3) from counts),
   'specialty',(select c.component from counts c join specialty s using(component) where c.available>=12),
   'weakness',(select component from counts join weakness on component=c where available>=12))
$$;

create function puntua_quiz_private.mission_eligible(d jsonb, available jsonb, ranks jsonb, target text default null)
returns boolean language sql immutable set search_path='' as $$
 select coalesce((d->>'enabled')::boolean and
   case d->>'metric'
     when 'mode' then case d->>'mode' when 'general' then (available->>'general')::boolean
        else available->>(d->>'mode') is not null end
     when 'subject' then coalesce((available->'counts'->>(d->>'component'))::int,0)>=12
       or ((available->>'general')::boolean and d->>'component'<>'abstract')
     when 'specialty' then available->>'specialty' is not null
       and (target is null or target=available->>'specialty')
       and (select max(value::int) from jsonb_each_text(ranks) where key not in ('general',available->>'specialty')) < 6
       and (target is not null or (ranks->>(available->>'specialty'))::int <=
         (select max(value::int) from jsonb_each_text(ranks) where key not in ('general',available->>'specialty')))
     when 'promotion' then exists(select from jsonb_each_text(ranks) where key<>'general' and value::int<6)
     when 'general' then (ranks->>'general')::int<6
     when 'balance' then coalesce((available->'counts'->>'abstract')::int,0)>=12
     else (available->>'general')::boolean or available->>'weakness' is not null or available->>'specialty' is not null
   end,false)
$$;

create function puntua_quiz_private.ensure_missions(u uuid, t timestamptz, ranks jsonb, available jsonb,
  only_special boolean default false) returns void language plpgsql set search_path='' as $$
declare
  bucket text;
  day_key date;
  end_at timestamptz;
  slots int;
  paused uuid;
begin
  foreach bucket in array (case when only_special then array['special'] else array['daily','weekly','special'] end) loop
    day_key:=puntua_quiz_private.mission_period(t,bucket);
    if bucket='special' then
      slots:=1;
      end_at:=null;
    else
      end_at:=(day_key+case bucket when 'daily' then 1 else 7 end)::timestamp at time zone 'America/Guayaquil';
      insert into puntua_quiz_private.mission_periods(user_id,kind,period,capacity)
        select u,bucket,day_key,case bucket when 'daily' then daily_count else weekly_count end
        from puntua_quiz_private.mission_settings on conflict do nothing;
      select capacity into slots from puntua_quiz_private.mission_periods
        where user_id=u and kind=bucket and period=day_key;
      update puntua_quiz_private.user_missions set state='expired',reason='period_ended'
        where user_id=u and kind=bucket and period<day_key and state='active';
    end if;
    update puntua_quiz_private.user_missions m
      set state=case bucket when 'special' then 'suspended' else 'blocked' end,reason='unavailable'
      where m.user_id=u and m.kind=bucket and m.period=day_key and m.state='active'
        and (not exists(select from puntua_quiz_private.mission_catalog d where d.id=m.mission_id and d.enabled)
          or not puntua_quiz_private.mission_eligible(m.definition,available,ranks,m.target_component));
    select greatest(0,slots-count(*)::integer) into slots from puntua_quiz_private.user_missions
      where user_id=u and kind=bucket and period=day_key and state in ('active','completed')
        and (bucket<>'special' or state='active');
    if bucket='special' and slots>0 then
      select id into paused from puntua_quiz_private.user_missions m where m.user_id=u and m.state='suspended'
        and m.kind='special' and exists(select from puntua_quiz_private.mission_catalog d where d.id=m.mission_id and d.enabled)
        and puntua_quiz_private.mission_eligible(m.definition,available,ranks,m.target_component)
        order by assigned_at,id limit 1;
      if found then
        update puntua_quiz_private.user_missions set state='active',reason=null where id=paused;
        slots:=0;
      end if;
    end if;
    if slots>0 then
      insert into puntua_quiz_private.user_missions(user_id,mission_id,kind,period,assigned_at,expires_at,definition,reference_ranks,target_component)
      select u,d.id,bucket,day_key,t,end_at,to_jsonb(d),ranks,
        case d.metric when 'specialty' then available->>'specialty' else d.component end
      from puntua_quiz_private.mission_catalog d
      where d.kind=bucket and puntua_quiz_private.mission_eligible(to_jsonb(d),available,ranks)
        and not exists(select from puntua_quiz_private.user_missions m where m.user_id=u and m.period=day_key and m.mission_id=d.id)
      order by exists(select from puntua_quiz_private.user_missions m where m.user_id=u and m.mission_id=d.id
          and m.period=day_key-case bucket when 'daily' then 1 when 'weekly' then 7 else 0 end),
        case when bucket='special' then d.id end,random()
      limit slots;
    end if;
  end loop;
end $$;

create function puntua_quiz_private.study_streak(u uuid, attempt uuid, study_date date)
returns integer language plpgsql set search_path='' as $$
declare s puntua_quiz_private.user_streaks; count_days integer; spent boolean:=false;
begin
  insert into puntua_quiz_private.user_streaks(user_id) values(u) on conflict do nothing;
  select * into strict s from puntua_quiz_private.user_streaks where user_id=u;
  if s.last_study>=study_date then return s.current_days; end if;
  if study_date-s.last_study=2 and s.auto_protect then
    update puntua_quiz_private.inventory set quantity=quantity-1
      where user_id=u and item='streak_protection' and quantity>0;
    spent:=found;
    if spent then
      insert into puntua_quiz_private.study_days(user_id,day,protected) values(u,study_date-1,true);
      update puntua_quiz_private.wallets set revision=revision+1 where user_id=u;
    end if;
  end if;
  count_days:=case when study_date-s.last_study=1 or spent then s.current_days+1 else 1 end;
  insert into puntua_quiz_private.study_days(user_id,day,attempt_id) values(u,study_date,attempt);
  update puntua_quiz_private.user_streaks set last_study=study_date,current_days=count_days,best_days=greatest(best_days,count_days)
    where user_id=u;
  return count_days;
end $$;

create function puntua_quiz_private.draw_chest(p_chest text,amount integer) returns text[]
language plpgsql set search_path='' as $$
declare
  ticket integer;
  item text;
  rewards text[]:='{}';
begin
  for n in 1..amount loop
    ticket:=floor(random()*1000);
    item:=case p_chest
      when 'common' then case when ticket<475 then 'fifty_fifty' when ticket<525 then 'skip_question' else 'streak_protection' end
      when 'special' then case when ticket<250 then 'fifty_fifty' when ticket<500 then 'skip_question' when ticket<750 then 'streak_protection' else 'xp_boost_2' end
      when 'superior' then case when ticket<332 then 'fifty_fifty' when ticket<664 then 'skip_question' when ticket<996 then 'xp_boost_2' else 'xp_boost_3' end
    end;
    rewards:=array_append(rewards,item);
  end loop;
  return rewards;
end $$;

create function puntua_quiz_private.reward_mission(m puntua_quiz_private.user_missions, at_time timestamptz)
returns boolean language plpgsql set search_path='' as $$
declare
  reward jsonb:=m.definition->'reward';
  n int:=(reward->>'quantity')::int;
begin
  insert into puntua_quiz_private.mission_rewards values(m.id,gen_random_uuid(),at_time,reward) on conflict do nothing;
  if not found then return false; end if;
  case reward->>'type'
  when 'sucres' then
    update puntua_quiz_private.wallets set balance=balance+n,revision=revision+1 where user_id=m.user_id;
  when 'item' then
    insert into puntua_quiz_private.inventory as i values(m.user_id,reward->>'item',n)
      on conflict(user_id,item) do update set quantity=i.quantity+excluded.quantity;
    update puntua_quiz_private.wallets set revision=revision+1 where user_id=m.user_id;
  when 'chest' then
    insert into puntua_quiz_private.chest_entitlements(assignment_id,user_id,ordinal,chest,rewards)
      select m.id,m.user_id,g,reward->>'item',case reward->>'item'
        when 'common' then puntua_quiz_private.draw_chest('common',3)
        when 'special' then puntua_quiz_private.draw_chest('special',5)
        when 'superior' then puntua_quiz_private.draw_chest('superior',7) end
      from generate_series(1,n) g;
  end case;
  update puntua_quiz_private.user_missions set state='completed',completed_at=at_time where id=m.id;
  return true;
end $$;

create function puntua_quiz_private.apply_mission_event() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  t timestamptz:=new.completed_at;
  u uuid:=new.user_id;
  day_key date:=puntua_quiz_private.mission_period(t,'daily');
  before_ranks jsonb;
  after_ranks jsonb;
  availability jsonb;
  hits jsonb;
  correct int;
  clean_correct int;
  total int:=jsonb_array_length(new.questions);
  streak int;
  m puntua_quiz_private.user_missions;
  goal int;
  value int;
  levels jsonb;
  component text;
  awarded jsonb:='[]';
  d jsonb;
begin
  if not new.progressive or u is null or old.completed_at is not null or t is null then return new; end if;
  before_ranks:=puntua_quiz_private.mission_ranks(u,new.result->'progression'->'changes');
  after_ranks:=puntua_quiz_private.mission_ranks(u);
  availability:=puntua_quiz_private.mission_availability(u,before_ranks);
  perform puntua_quiz_private.ensure_missions(u,t,before_ranks,availability);

  select coalesce(sum(n),0),coalesce(sum(clean),0),coalesce(jsonb_object_agg(c,clean),'{}') into correct,clean_correct,hits
  from (select q->>'component' c,count(*) n,count(*) filter(where not new.assistance?(q->>'id')) clean
    from jsonb_array_elements(new.questions) q where new.answers->>(q->>'id')=q->>'correct' group by 1) per_subject;
  insert into puntua_quiz_private.mission_events values(new.id,u,t,jsonb_build_object(
    'mode',new.mode,'component',new.component,'total',total,'correct',correct,'incorrect',total-correct,
    'grade',10*correct::numeric/total,'unassisted',hits,'unassistedTotal',clean_correct,
    'assistance',new.assistance,'booster',new.booster,'xpChanges',new.result->'progression'->'changes',
    'before',before_ranks,'after',after_ranks))
    on conflict do nothing;
  if not found then return new; end if;
  streak:=puntua_quiz_private.study_streak(u,new.id,day_key);
  for m in select * from puntua_quiz_private.user_missions
    where user_id=u and state='active' and assigned_at<=t and (expires_at is null or t<expires_at)
  loop
    insert into puntua_quiz_private.mission_event_progress values(m.id,new.id) on conflict do nothing;
    if not found then continue; end if;
    d:=m.definition;
    goal:=(d->>'goal')::int;
    levels:=m.components;
    value:=case d->>'metric'
      when 'quizzes' then m.progress+1
      when 'correct' then m.progress+clean_correct
      when 'best' then greatest(m.progress,clean_correct)
      when 'subject' then m.progress+coalesce((hits->>(d->>'component'))::int,0)
      when 'clean' then m.progress+(new.booster=1 and new.assistance='{}')::int
      when 'mode' then m.progress+(new.mode=d->>'mode')::int
      when 'grade' then m.progress+(correct*10>=total*(d->'conditions'->>'grade')::int)::int
      when 'streak' then streak
      when 'promotion' then (exists(select from jsonb_each_text(after_ranks) a
        where a.value::int>greatest((before_ranks->>a.key)::int,(m.reference_ranks->>a.key)::int)))::int
      when 'general' then ((after_ranks->>'general')::int>
        greatest((before_ranks->>'general')::int,(m.reference_ranks->>'general')::int))::int
      when 'specialty' then (availability->>'specialty'=m.target_component
        and (after_ranks->>m.target_component)::int>greatest((before_ranks->>m.target_component)::int,(m.reference_ranks->>m.target_component)::int)
        and (after_ranks->>m.target_component)::int>(select max(other.value::int) from jsonb_each_text(after_ranks) other
          where other.key not in ('general',m.target_component)))::int
      else m.progress end;
    if d->>'metric'='balance' then
      foreach component in array array['math','language','social','science','abstract'] loop
        levels:=levels||jsonb_build_object(component,least(goal,coalesce((levels->>component)::int,0)+coalesce((hits->>component)::int,0)));
      end loop;
      select min(j.value::int) into value from jsonb_each_text(levels) j;
    end if;
    update puntua_quiz_private.user_missions set progress=least(goal,value),components=levels where id=m.id;
    if value>=goal and puntua_quiz_private.reward_mission(m,t) then
      awarded:=awarded||jsonb_build_array(jsonb_build_object('title',d->>'title','reward',d->'reward'));
    end if;
  end loop;
  perform puntua_quiz_private.ensure_missions(u,t,after_ranks,puntua_quiz_private.mission_availability(u,after_ranks),true);
  new.result:=new.result||jsonb_build_object('missionRewards',awarded);
  return new;
end $$;

-- PostgreSQL ejecuta los triggers BEFORE de la misma clase por orden alfabético.
create trigger zz_learning_missions before update of completed_at on puntua_quiz_private.attempts
for each row execute function puntua_quiz_private.apply_mission_event();

create function public.learning_missions(p_auto_protect boolean default null) returns jsonb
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
      'progress',m.progress,'components',m.components,'completed',m.state='completed') order by m.kind,m.assigned_at,m.mission_id)
      from puntua_quiz_private.user_missions m where m.user_id=u and m.state in ('active','completed')
      and (m.period in (day_key,week_key) or (m.kind='special' and m.state='active'))),'[]'),
    'lastSpecial',(select jsonb_build_object('title',definition->>'title','reward',definition->'reward')
      from puntua_quiz_private.user_missions where user_id=u and kind='special' and state='completed' order by completed_at desc limit 1),
    'specialRemaining',(select count(*) from puntua_quiz_private.mission_catalog c where c.kind='special' and
      not exists(select from puntua_quiz_private.user_missions m where m.user_id=u and m.mission_id=c.id and m.state='completed')),
    'chests',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'chest',e.chest) order by e.id)
      from puntua_quiz_private.chest_entitlements e where e.user_id=u and not exists(select from puntua_quiz_private.chest_purchases p where p.entitlement_id=e.id)),'[]'));
end $$;

revoke all on function public.learning_missions(boolean) from public,anon,authenticated;
grant execute on function public.learning_missions(boolean) to authenticated;
revoke all on function puntua_quiz_private.rank_level(bigint),puntua_quiz_private.mission_period(timestamptz,text),
  puntua_quiz_private.mission_ranks(uuid,jsonb),puntua_quiz_private.mission_availability(uuid,jsonb),
  puntua_quiz_private.mission_eligible(jsonb,jsonb,jsonb,text),puntua_quiz_private.ensure_missions(uuid,timestamptz,jsonb,jsonb,boolean),
  puntua_quiz_private.study_streak(uuid,uuid,date),puntua_quiz_private.draw_chest(text,integer),
  puntua_quiz_private.reward_mission(puntua_quiz_private.user_missions,timestamptz),puntua_quiz_private.apply_mission_event()
  from public,anon,authenticated;
notify pgrst,'reload schema';
commit;
