begin;

alter table public.profiles
  add column if not exists knowledge_area text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_knowledge_area_check'
  ) then
    alter table public.profiles add constraint profiles_knowledge_area_check
      check (knowledge_area in (
        'matematicas',
        'lengua_literatura',
        'ciencias_sociales',
        'ciencias_naturales',
        'razonamiento_abstracto'
      ));
  end if;
end
$$;

commit;
