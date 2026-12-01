-- После регистрации и подтверждения почты замените адрес.
begin;
do $$
declare account uuid;
begin
lock table workshop.profiles in share row exclusive mode;
if exists(select from workshop.profiles where role='admin') then raise exception 'Администратор уже существует'; end if;
select id into strict account from auth.users where lower(email)=lower('CHANGE_ME@example.invalid') and email_confirmed_at is not null;
update workshop.profiles set role='admin' where id=account;
if not found then raise exception 'Профиль отсутствует: проверьте порядок установки'; end if;
insert into workshop.employees(profile_id,specialty) values(account,'Управление центром');
insert into workshop.audit_logs(actor,action,record_id) values(account,'account',account::text);
end $$;
commit;
