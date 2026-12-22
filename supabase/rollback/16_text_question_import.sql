begin;
-- Detiene nuevas importaciones; conserva todas las preguntas e intentos.
-- La corrección de permisos de la migración 15 sigue vigente.
drop function if exists puntua_quiz_private.import_questions(jsonb, boolean);
notify pgrst, 'reload schema';
commit;
