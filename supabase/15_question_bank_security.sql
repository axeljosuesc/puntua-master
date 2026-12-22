begin;

-- La evaluación utiliza RPC SECURITY DEFINER. Los roles de la aplicación
-- no necesitan permisos sobre las filas o las columnas del banco.
alter table public.preguntas enable row level security;
revoke all on table public.preguntas from public, anon, authenticated;
do $$
declare column_list text;
begin
  select string_agg(quote_ident(attname), ', ' order by attnum) into column_list
  from pg_attribute
  where attrelid = 'public.preguntas'::regclass and attnum > 0 and not attisdropped;
  execute format('revoke select (%s), insert (%s), update (%s), references (%s) on table public.preguntas from public, anon, authenticated',
    column_list, column_list, column_list, column_list);
end $$;
notify pgrst, 'reload schema';
commit;
