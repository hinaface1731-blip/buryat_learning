-- PostgreSQL grants EXECUTE to PUBLIC by default. Revoking only from anon
-- does not remove privileges inherited from PUBLIC.
revoke execute on function public.add_friend(text) from public, anon;
revoke execute on function public.weekly_leaderboard(date) from public, anon;
grant execute on function public.add_friend(text) to authenticated;
grant execute on function public.weekly_leaderboard(date) to authenticated;

-- New projects may require explicit grants for the Data API. Keep ownership
-- checks in the RLS policies from the initial migration.
revoke all on table public.progress, public.profiles, public.friends, public.chat_usage from public, anon, authenticated;
grant select, insert, update on table public.progress to authenticated;
grant select on table public.profiles to authenticated;
grant update (name, avatar) on table public.profiles to authenticated;
grant select, delete on table public.friends to authenticated;
grant select, insert, update on table public.chat_usage to service_role;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
