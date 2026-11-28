revoke execute on function public.ct_campus_snapshot() from anon;
revoke execute on function public.ct_clear_campus_activities() from anon, authenticated;
revoke execute on function public.ct_score_windows(jsonb) from anon, authenticated;
