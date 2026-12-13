begin;

create table puntua_quiz_private.component_progress (
  user_id uuid references puntua_quiz_private.wallets on delete cascade,
  component text check(component in ('math','social','language','science','abstract')),
  xp bigint not null default 0 check(xp>=0),
  correct bigint not null default 0,
  total bigint not null default 0 check(total>=correct and correct>=0),
  primary key(user_id,component)
);
create table puntua_quiz_private.block_progress (
  user_id uuid references puntua_quiz_private.wallets on delete cascade,
  component text not null,
  block text not null,
  correct bigint not null default 0,
  total bigint not null default 0 check(total>=correct and correct>=0),
  primary key(user_id,component,block)
);
alter table puntua_quiz_private.component_progress enable row level security;
alter table puntua_quiz_private.block_progress enable row level security;
revoke all on puntua_quiz_private.component_progress,puntua_quiz_private.block_progress from public,anon,authenticated;

-- Los intentos anteriores conservan su contrato original.
alter table puntua_quiz_private.attempts
  add column progressive boolean not null default false,
  add column draft jsonb not null default '{}',
  add column assistance jsonb not null default '{}',
  add column booster integer not null default 1 check(booster in (1,2,3)),
  add column abandoned_at timestamptz;
-- Solo resume_learning_quiz activa la progresión para clientes compatibles.

create function public.learning_progress() returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_object_agg(component,jsonb_build_object('xp',xp,'correct',correct,'total',total)),'{}')
  from puntua_quiz_private.component_progress where user_id=auth.uid()
$$;

create function puntua_quiz_private.apply_learning_grade() returns trigger language plpgsql security definer set search_path='' as $$
declare
  c record;
  old_xp bigint;
  applied bigint:=0;
  gained bigint:=0;
  lost bigint:=0;
  coins integer:=0;
  assisted integer:=0;
  changes jsonb:='{}';
begin
  if not new.progressive or new.user_id is null or old.completed_at is not null or new.completed_at is null then return new; end if;
  if new.abandoned_at is not null then raise exception 'Intento abandonado'; end if;
  perform public.learning_wallet();
  perform 1 from puntua_quiz_private.wallets where user_id=new.user_id for update;
  for c in
    with responses as (
      select q->>'component' component, q->>'block' block,
        coalesce(new.assistance->(q->>'id')->>'item','') aid,
        new.answers->>(q->>'id')=q->>'correct' hit,
        case (q->>'level')::int when 1 then 20 when 2 then 30 when 3 then 40 end base
      from jsonb_array_elements(new.questions) q
    )
    select component,block,grouping(block) as component_total,
      count(*) filter(where aid='') total,count(*) filter(where aid='' and hit) correct,
      count(*) filter(where aid<>'') assisted,
      sum(case when hit and aid<>'skip_question' then base*new.booster/(case when aid='fifty_fifty' then 2 else 1 end) else 0 end) positive,
      sum(case when not hit and aid<>'skip_question' then base/2 else 0 end) negative
    from responses group by grouping sets((component),(component,block))
  loop
    if c.component_total=1 then
      select xp into old_xp from puntua_quiz_private.component_progress where user_id=new.user_id and component=c.component;
      old_xp:=coalesce(old_xp,0);
      insert into puntua_quiz_private.component_progress as p values(new.user_id,c.component,greatest(0,old_xp+c.positive-c.negative),c.correct,c.total)
        on conflict(user_id,component) do update set xp=excluded.xp,correct=p.correct+excluded.correct,total=p.total+excluded.total;
      changes:=changes||jsonb_build_object(c.component,jsonb_build_array(old_xp,greatest(0,old_xp+c.positive-c.negative)));
      applied:=applied+greatest(-old_xp,c.positive-c.negative);
      gained:=gained+c.positive; lost:=lost+c.negative; coins:=coins+5*c.correct; assisted:=assisted+c.assisted;
    elsif c.block is not null and c.total>0 then
      insert into puntua_quiz_private.block_progress as p values(new.user_id,c.component,c.block,c.correct,c.total)
        on conflict(user_id,component,block) do update set correct=p.correct+excluded.correct,total=p.total+excluded.total;
    end if;
  end loop;
  update puntua_quiz_private.wallets set balance=balance+coins,revision=revision+1 where user_id=new.user_id;
  new.result:=new.result||jsonb_build_object('progression',jsonb_build_object('positive',gained,'negative',lost,'net',applied,'sucres',coins,'assisted',assisted,'changes',changes));
  return new;
end $$;
create trigger learning_grade before update of completed_at on puntua_quiz_private.attempts for each row execute function puntua_quiz_private.apply_learning_grade();
revoke all on function puntua_quiz_private.apply_learning_grade(),public.learning_progress() from public,anon,authenticated;
grant execute on function public.learning_progress() to authenticated;

notify pgrst,'reload schema';
commit;
