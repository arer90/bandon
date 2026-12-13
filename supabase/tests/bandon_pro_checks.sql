-- Optional regression test after applying bandon_pro.sql to a disposable project.
-- Never run synthetic account fixtures on a production project's real Auth data.
-- Prerequisite: two deactivated QA users supplied through the fixture variables.
-- Run via psql with -v qa_pro_id=<uuid> -v qa_free_id=<uuid>.
begin;
select set_config('bandon.qa_pro_id', :'qa_pro_id', true);
select set_config('bandon.qa_free_id', :'qa_free_id', true);
insert into public.bandon_plan_grants(user_id,plan,expires_at)
values(current_setting('bandon.qa_pro_id')::uuid,'pro',now()+interval '1 day')
on conflict(user_id) do update set expires_at=excluded.expires_at;
delete from public.bandon_plan_grants where user_id=current_setting('bandon.qa_free_id')::uuid;
set role authenticated;
select set_config('request.jwt.claim.sub', current_setting('bandon.qa_free_id'),true);
do $$
begin
  if exists(select 1 from public.bandon_plan_grants) then raise exception 'Free user saw a Pro grant'; end if;
  begin
    insert into public.bandon_plan_grants values(auth.uid(),'pro',now()+interval '1 day');
    raise exception 'Free user granted its own Pro access';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.bandon_pro_review_schedule values(auth.uid(),'writing',20,current_date,7);
    raise exception 'Free user created a Pro schedule';
  exception when insufficient_privilege then null;
  end;
end
$$;
select set_config('request.jwt.claim.sub', current_setting('bandon.qa_pro_id'),true);
insert into public.bandon_pro_review_schedule values(auth.uid(),'writing',20,current_date,7)
on conflict(user_id) do update set minutes=excluded.minutes;
do $$
begin
  if not exists(select 1 from public.bandon_pro_review_schedule where user_id=auth.uid()) then raise exception 'Pro user could not read its own schedule'; end if;
  if exists(select 1 from public.bandon_pro_review_schedule where user_id<>auth.uid()) then raise exception 'Pro user saw another account'; end if;
end
$$;
reset role;
update public.bandon_plan_grants set expires_at=now()-interval '1 second' where user_id=current_setting('bandon.qa_pro_id')::uuid;
set role authenticated;
do $$
begin
  update public.bandon_pro_review_schedule set minutes=10 where user_id=auth.uid();
  if found then raise exception 'Expired Pro was able to modify its schedule'; end if;
end
$$;
reset role;
rollback;
