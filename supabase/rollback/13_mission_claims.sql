-- Retoma la entrega automática de nuevas misiones. Mantiene la lectura y reclamación
-- de derechos ya creados. Mantener un cliente con reclamación para cobrarlos.
begin;
alter table puntua_quiz_private.mission_settings alter column daily_count set default 2;
alter table puntua_quiz_private.mission_settings alter column weekly_count set default 2;
update puntua_quiz_private.mission_settings
set daily_count=case when daily_count=3 then 2 else daily_count end,
    weekly_count=case when weekly_count=3 then 2 else weekly_count end;
create or replace function puntua_quiz_private.reward_mission(m puntua_quiz_private.user_missions, at_time timestamptz)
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
commit;
