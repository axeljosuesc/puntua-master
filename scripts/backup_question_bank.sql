-- Ejecutar como administrador, solo lectura. Exportar el resultado completo a
-- un archivo privado por medio del SQL Editor. Contiene claves académicas.
select jsonb_agg(to_jsonb(q) order by q.id) as question_bank from public.preguntas q;
-- Antes de un despliegue, guardar también esquema y ACL mediante pg_dump
-- con conexión administrativa, y confirmar la restauración en una base de pruebas.
