-- PostgreSQL grants EXECUTE to PUBLIC by default. Revoking only from anon
-- does not remove privileges inherited from PUBLIC.
revoke execute on function public.add_friend(text) from public, anon;
revoke execute on function public.weekly_leaderboard(date) from public, anon;
grant execute on function public.add_friend(text) to authenticated;
grant execute on function public.weekly_leaderboard(date) to authenticated;
