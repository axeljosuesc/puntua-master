-- Una sola foto por cuenta. No hay URL pública ni referencia editable en profiles.
begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('puntua-avatars', 'puntua-avatars', false, 524288, array['image/jpeg']);

-- Limitar también las políticas permisivas de otros módulos que abarquen varios buckets.
create policy "puntua_avatar_scope" on storage.objects as restrictive
for all to public
using (bucket_id <> 'puntua-avatars' or name = (select auth.uid())::text || '/avatar.jpg')
with check (bucket_id <> 'puntua-avatars' or name = (select auth.uid())::text || '/avatar.jpg');

create policy "puntua_avatar_owner" on storage.objects
for all to authenticated
using (bucket_id = 'puntua-avatars' and name = (select auth.uid())::text || '/avatar.jpg')
with check (bucket_id = 'puntua-avatars' and name = (select auth.uid())::text || '/avatar.jpg');

commit;
