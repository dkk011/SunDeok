-- Authentication > Users 에서 두 사람 계정을 만든 다음, 이메일을 바꿔 실행합니다.
insert into public.members (user_id, slot)
select id, 'a' from auth.users where email = '내이메일@example.com'
union all
select id, 'b' from auth.users where email = '여자친구이메일@example.com'
on conflict (user_id) do update set slot = excluded.slot;

select slot, user_id from public.members order by slot;  -- 두 줄이 보여야 정상
