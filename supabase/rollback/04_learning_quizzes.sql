-- Reversión manual de la migración 04. Ejecutar solo con autorización.
-- Deshabilita los quizzes y restaura el acceso directo anterior, incluidas
-- las claves de respuestas. Conserva el banco y los intentos guardados.

begin;

revoke execute on function public.start_learning_quiz(text,text)
  from public, anon, authenticated;
revoke execute on function public.finish_learning_quiz(uuid,uuid,jsonb)
  from public, anon, authenticated;

grant select, insert, update, delete, truncate, references, trigger, maintain
  on table public.preguntas to anon, authenticated;

notify pgrst, 'reload schema';

commit;
