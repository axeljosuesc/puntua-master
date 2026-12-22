-- Desactiva la selección visual y Abstracto. Conserva los recursos, derechos e intentos existentes.
begin;
select puntua_quiz_private.configure_bank(false,false,false);
notify pgrst,'reload schema';
commit;
