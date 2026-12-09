-- Nachtrat Online only. Never apply to the local game's Vercel project.
create schema if not exists nachtrat_private;
revoke all on schema nachtrat_private from public, anon, authenticated;
grant usage on schema nachtrat_private to service_role;

create table nachtrat_private.rooms (
 id uuid primary key, code text not null unique, version bigint not null default 1,
 document jsonb not null, expires_at timestamptz not null default clock_timestamp()+interval '24 hours'
);
create table nachtrat_private.receipts (
 auth_id uuid not null, command_id uuid not null, room_id uuid not null references nachtrat_private.rooms on delete cascade,
 payload_hash text not null, response jsonb not null, primary key(auth_id,command_id)
);
create table nachtrat_private.rate_limits (key text primary key, bucket bigint not null, count integer not null, touched_at timestamptz not null default clock_timestamp());
alter table nachtrat_private.rooms enable row level security;
alter table nachtrat_private.receipts enable row level security;
alter table nachtrat_private.rate_limits enable row level security;
grant all on all tables in schema nachtrat_private to service_role;

-- Contains only an opaque change token for the authenticated member's projection.
-- No role, action, timestamp, public/private global revision or game document.
create table public.nachtrat_notifications (
 room_id uuid not null references nachtrat_private.rooms on delete cascade,
 auth_id uuid not null, member_id uuid not null, view_revision text not null,
 primary key(room_id,auth_id)
);
alter table public.nachtrat_notifications enable row level security;
revoke all on public.nachtrat_notifications from public,anon,authenticated;
grant select on public.nachtrat_notifications to authenticated;
grant all on public.nachtrat_notifications to service_role;
create policy own_notifications on public.nachtrat_notifications for select to authenticated
 using(auth_id=(select auth.uid()));

create function public.nachtrat_load(p_locator text,p_auth uuid,p_command uuid default null)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare r nachtrat_private.rooms; receipt jsonb;
begin
 select * into r from nachtrat_private.rooms where (id::text=p_locator or code=p_locator) and expires_at>clock_timestamp();
 if not found then return null; end if;
 select jsonb_build_object('hash',payload_hash,'response',response) into receipt from nachtrat_private.receipts where auth_id=p_auth and command_id=p_command and room_id=r.id;
 return jsonb_build_object('room',r.document,'version',r.version,'now',floor(extract(epoch from clock_timestamp())*1000),'receipt',receipt);
end $$;

create function public.nachtrat_receipt(p_auth uuid,p_command uuid)
returns jsonb language sql security invoker set search_path='' as $$
 select jsonb_build_object('hash',payload_hash,'response',response) from nachtrat_private.receipts c join nachtrat_private.rooms r on r.id=c.room_id where auth_id=p_auth and command_id=p_command and r.expires_at>clock_timestamp();
$$;

create function public.nachtrat_notify(p_room uuid,p_notifications jsonb)
returns void language plpgsql security invoker set search_path='' as $$
begin
 delete from public.nachtrat_notifications n where n.room_id=p_room and not exists(select 1 from jsonb_array_elements(p_notifications) j where (j->>'auth_id')::uuid=n.auth_id);
 insert into public.nachtrat_notifications(room_id,auth_id,member_id,view_revision)
 select p_room,(j->>'auth_id')::uuid,(j->>'member_id')::uuid,j->>'view_revision' from jsonb_array_elements(p_notifications) j
 on conflict(room_id,auth_id) do update set member_id=excluded.member_id,view_revision=excluded.view_revision
 where nachtrat_notifications.view_revision is distinct from excluded.view_revision or nachtrat_notifications.member_id is distinct from excluded.member_id;
end $$;

create function public.nachtrat_create(p_document jsonb,p_auth uuid,p_command uuid,p_hash text,p_notifications jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare old jsonb; response jsonb;
begin
 perform pg_advisory_xact_lock(hashtextextended(p_auth::text||p_command::text,0));
 old:=public.nachtrat_receipt(p_auth,p_command);
 if old is not null then return jsonb_build_object('status','duplicate','receipt',old);end if;
 response:=jsonb_build_object('roomId',p_document->>'id');
 insert into nachtrat_private.rooms(id,code,document) values((p_document->>'id')::uuid,p_document->>'code',p_document);
 insert into nachtrat_private.receipts values(p_auth,p_command,(p_document->>'id')::uuid,p_hash,response);
 perform public.nachtrat_notify((p_document->>'id')::uuid,p_notifications);
 return jsonb_build_object('status','ok','response',response);
end $$;

create function public.nachtrat_commit(p_room uuid,p_version bigint,p_document jsonb,p_auth uuid,p_command uuid,p_hash text,p_response jsonb,p_gate text,p_notifications jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare r nachtrat_private.rooms; receipt jsonb; now_ms bigint; deadline_ms bigint; doc jsonb; delta bigint;
begin
 select * into r from nachtrat_private.rooms where id=p_room and expires_at>clock_timestamp() for update;
 if not found then return jsonb_build_object('status','gone');end if;
 receipt:=public.nachtrat_receipt(p_auth,p_command);
 if receipt is not null then return jsonb_build_object('status','duplicate','receipt',receipt);end if;
 if r.version<>p_version then return jsonb_build_object('status','conflict');end if;
 now_ms:=floor(extract(epoch from clock_timestamp())*1000);
 deadline_ms:=(r.document#>>'{play,window,deadlineAt}')::bigint;
 if p_gate='action' and (r.document#>>'{play,window,paused}' is not null or (deadline_ms is not null and now_ms>=deadline_ms)) then return jsonb_build_object('status','deadline');end if;
 -- Rebase a freshly opened phase to commit time: reconnect never consumes its new window.
 doc:=p_document;
 if doc#>>'{play,window,id}' is distinct from r.document#>>'{play,window,id}' and doc#>>'{play,window,id}' is not null then
   delta:=now_ms-(doc#>>'{play,window,startedAt}')::bigint;
   doc:=jsonb_set(doc,'{play,window,startedAt}',to_jsonb(now_ms));
   if doc#>>'{play,window,deadlineAt}' is not null then doc:=jsonb_set(doc,'{play,window,deadlineAt}',to_jsonb((doc#>>'{play,window,deadlineAt}')::bigint+delta));end if;
 end if;
 update nachtrat_private.rooms set document=doc,code=doc->>'code',version=version+1,
   expires_at=case when (doc->>'activityAt')::bigint>(r.document->>'activityAt')::bigint then clock_timestamp()+interval '24 hours' else expires_at end where id=p_room;
 if p_command is not null then insert into nachtrat_private.receipts values(p_auth,p_command,p_room,p_hash,p_response);end if;
 perform public.nachtrat_notify(p_room,p_notifications);
 return jsonb_build_object('status','ok','room',doc,'response',p_response,'now',now_ms);
end $$;

create function public.nachtrat_rate(p_key text,p_limit integer,p_seconds integer)
returns boolean language plpgsql security invoker set search_path='' as $$
declare b bigint; n integer;
begin
 b:=floor(extract(epoch from clock_timestamp())/p_seconds);
 insert into nachtrat_private.rate_limits(key,bucket,count) values(p_key,b,1)
 on conflict(key) do update set bucket=b,touched_at=clock_timestamp(),count=case when rate_limits.bucket=b then rate_limits.count+1 else 1 end returning count into n;
 return n<=p_limit;
end $$;

create function public.nachtrat_cleanup() returns integer language plpgsql security invoker set search_path='' as $$
declare n integer;
begin
 delete from nachtrat_private.rooms where expires_at<clock_timestamp();get diagnostics n=row_count;
 delete from nachtrat_private.rate_limits where touched_at<clock_timestamp()-interval '48 hours';
 return n;
end $$;

revoke all on function public.nachtrat_load(text,uuid,uuid), public.nachtrat_receipt(uuid,uuid), public.nachtrat_notify(uuid,jsonb), public.nachtrat_create(jsonb,uuid,uuid,text,jsonb), public.nachtrat_commit(uuid,bigint,jsonb,uuid,uuid,text,jsonb,text,jsonb), public.nachtrat_rate(text,integer,integer), public.nachtrat_cleanup() from public,anon,authenticated;
grant execute on function public.nachtrat_load(text,uuid,uuid), public.nachtrat_receipt(uuid,uuid), public.nachtrat_notify(uuid,jsonb), public.nachtrat_create(jsonb,uuid,uuid,text,jsonb), public.nachtrat_commit(uuid,bigint,jsonb,uuid,uuid,text,jsonb,text,jsonb), public.nachtrat_rate(text,integer,integer), public.nachtrat_cleanup() to service_role;

-- Optional optimization; the authenticated 2-second poll also works without Realtime.
do $$ begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime') then
  alter publication supabase_realtime add table public.nachtrat_notifications;
 end if;
end $$;
