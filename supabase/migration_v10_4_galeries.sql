-- NATBEDS V10.4 : galeries hôtels et chambres, sans modification des tarifs ou des finances.
create table if not exists public.hotel_gallery_v10_4 (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  room_id uuid references public.room_types(id) on delete cascade,
  photo_url text not null,
  storage_path text not null unique,
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  constraint valid_gallery_url check (photo_url like 'https://%')
);
create index if not exists hotel_gallery_v10_4_hotel_room_idx on public.hotel_gallery_v10_4(hotel_id,room_id,created_at);

-- Garantit qu'une image de chambre reste rattachée à une chambre du même hôtel.
create or replace function public.verify_gallery_room_v10_4()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.room_id is not null and not exists (
    select 1 from public.room_types r where r.id=new.room_id and r.hotel_id=new.hotel_id
  ) then raise exception 'La chambre ne fait pas partie de cet hôtel'; end if;
  if new.storage_path not like auth.uid()::text || '/%' then
    raise exception 'Chemin de stockage non autorisé';
  end if;
  return new;
end $$;
drop trigger if exists verify_gallery_room_v10_4_trigger on public.hotel_gallery_v10_4;
create trigger verify_gallery_room_v10_4_trigger before insert or update on public.hotel_gallery_v10_4
for each row execute function public.verify_gallery_room_v10_4();

alter table public.hotel_gallery_v10_4 enable row level security;
grant select,insert,delete on public.hotel_gallery_v10_4 to authenticated;
revoke update on public.hotel_gallery_v10_4 from authenticated;

drop policy if exists gallery_v10_4_read on public.hotel_gallery_v10_4;
create policy gallery_v10_4_read on public.hotel_gallery_v10_4
for select to authenticated using (
  public.is_admin() or exists (
    select 1 from public.hotels h where h.id=hotel_id and h.dmc_id=public.my_dmc()
  ) or (
    public.is_approved_agency() and exists (
      select 1 from public.hotels h where h.id=hotel_id and h.status='published'
    ) and (room_id is null or exists (
      select 1 from public.room_types rt where rt.id=room_id and rt.is_public=true
    ))
  )
);
drop policy if exists gallery_v10_4_insert on public.hotel_gallery_v10_4;
create policy gallery_v10_4_insert on public.hotel_gallery_v10_4
for insert to authenticated with check (
  created_by=auth.uid() and
  (public.is_admin() or exists (
    select 1 from public.hotels h where h.id=hotel_id and h.dmc_id=public.my_dmc() and h.status='draft'
  ))
);
drop policy if exists gallery_v10_4_delete on public.hotel_gallery_v10_4;
create policy gallery_v10_4_delete on public.hotel_gallery_v10_4
for delete to authenticated using (
  public.is_admin() or exists (
    select 1 from public.hotels h where h.id=hotel_id and h.dmc_id=public.my_dmc() and h.status='draft'
  )
);

-- Suppression de fichiers uniquement à l'intérieur du dossier propre à l'utilisateur.
drop policy if exists photo_delete_owner_v10_4 on storage.objects;
create policy photo_delete_owner_v10_4 on storage.objects
for delete to authenticated using (
  bucket_id='hotel-photos'
  and (storage.foldername(name))[1]=auth.uid()::text
  and (public.is_admin() or public.my_role()='dmc')
);
