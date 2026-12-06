-- Zastosowane przez konektor Supabase (avatars_bucket_and_policies).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 262144, array['image/jpeg', 'image/png'])
on conflict (id) do nothing;

-- Użytkownik widzi/wgrywa/zmienia/usuwa wyłącznie <jego_id>/avatar.jpg; zablokowane konto nie wgrywa.
create policy avatars_select_own on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and name = auth.uid()::text || '/avatar.jpg');
create policy avatars_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and name = auth.uid()::text || '/avatar.jpg' and not public.is_blocked());
create policy avatars_update_own on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and name = auth.uid()::text || '/avatar.jpg' and not public.is_blocked())
  with check (bucket_id = 'avatars' and name = auth.uid()::text || '/avatar.jpg' and not public.is_blocked());
create policy avatars_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and name = auth.uid()::text || '/avatar.jpg');

-- profiles.avatar_url może wskazywać tylko na własny plik w tym buckecie.
alter table public.profiles add constraint profiles_avatar_url_check
  check (avatar_url is null or avatar_url like 'https://swdjxwbflhcembgkdmzt.supabase.co/storage/v1/object/public/avatars/' || id::text || '/avatar.jpg%');
