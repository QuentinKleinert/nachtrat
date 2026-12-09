-- The dashboard-created RLS event trigger is not an application RPC.
revoke execute on function public.rls_auto_enable() from public,anon,authenticated;
create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('nachtrat-expired-rooms','15 * * * *','select public.nachtrat_cleanup()');
