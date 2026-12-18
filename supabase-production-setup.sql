-- SoftwareKatalog.id production Storage policies
-- Before running: replace the admin UUID literals below with the UUID of the
-- admin user created in this Supabase project's Auth users. Configure the same
-- UUID as SUPABASE_ADMIN_USER_ID in the matching Vercel environment.
-- This bucket contains public website assets, so public reads/listing are allowed.
-- All writes and deletes are restricted to the one configured admin UUID.

insert into storage.buckets (id, name, public)
values ('katalog-assets', 'katalog-assets', true)
on conflict (id) do update set public = excluded.public;

-- Make this script rerunnable without removing unrelated policies, including
-- policies that may also cover other buckets. Review older policies manually.
drop policy if exists "Read katalog content and admin thumbnails" on storage.objects;
drop policy if exists "Configured admin insert katalog assets" on storage.objects;
drop policy if exists "Configured admin update katalog assets" on storage.objects;
drop policy if exists "Configured admin delete katalog assets" on storage.objects;

create policy "Read katalog content and admin thumbnails"
on storage.objects
for select
to anon, authenticated
using (
  bucket_id = 'katalog-assets'
  and (
    name = 'cms/site-content.json'
    or name like 'hero-slide-%'
    or (
      name like 'sw-thumb-%'
      and (select auth.uid()) = 'f9629d40-4e47-4b22-a085-9b962f8a40af'::uuid
    )
  )
);

create policy "Configured admin insert katalog assets"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'katalog-assets'
  and (select auth.uid()) = 'f9629d40-4e47-4b22-a085-9b962f8a40af'::uuid
  and (
    name = 'cms/site-content.json'
    or name like 'hero-slide-%'
    or name like 'sw-thumb-%'
  )
);

create policy "Configured admin update katalog assets"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'katalog-assets'
  and (select auth.uid()) = 'f9629d40-4e47-4b22-a085-9b962f8a40af'::uuid
  and (
    name = 'cms/site-content.json'
    or name like 'hero-slide-%'
    or name like 'sw-thumb-%'
  )
)
with check (
  bucket_id = 'katalog-assets'
  and (select auth.uid()) = 'f9629d40-4e47-4b22-a085-9b962f8a40af'::uuid
  and (
    name = 'cms/site-content.json'
    or name like 'hero-slide-%'
    or name like 'sw-thumb-%'
  )
);

create policy "Configured admin delete katalog assets"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'katalog-assets'
  and (select auth.uid()) = 'f9629d40-4e47-4b22-a085-9b962f8a40af'::uuid
  and (
    name = 'cms/site-content.json'
    or name like 'hero-slide-%'
    or name like 'sw-thumb-%'
  )
);

-- Review all remaining policies in Supabase Dashboard after applying this file.
-- Remove any policy that grants anon/public INSERT, UPDATE, or DELETE access.
