-- Admin > Bug / feedback: delete a ticket for good.
create or replace function public.admin_feedback_delete(p_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  delete from public.feedback where id = p_id;
end;
$$;
revoke all on function public.admin_feedback_delete(bigint) from public, anon;
grant execute on function public.admin_feedback_delete(bigint) to authenticated;
