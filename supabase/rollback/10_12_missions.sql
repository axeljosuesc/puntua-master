-- Reversión operativa. Ejecutar junto con el retorno del cliente a la versión anterior.
-- Las misiones, premios, derechos y rachas permanecen almacenados.
begin;
alter table puntua_quiz_private.attempts disable trigger zz_learning_missions;
revoke execute on function public.learning_missions(boolean),public.open_mission_chest(uuid) from authenticated;
notify pgrst,'reload schema';
commit;
