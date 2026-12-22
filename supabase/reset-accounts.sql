-- تحذير: حذف نهائي لا يمكن التراجع عنه. يُبقي حسابَي الإدارة فقط. شغّله في Supabase SQL Editor.
begin;
delete from auth.users
 where email is null or lower(email) not in ('shrktalagha1@gmail.com','ahmad117ndnd@gmail.com');
truncate table public.app_events, public.site_events restart identity;
commit;
