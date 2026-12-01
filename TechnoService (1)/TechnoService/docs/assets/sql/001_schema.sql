begin;
create schema workshop;
revoke all on schema workshop from public;
grant usage on schema workshop to authenticated;
set local search_path=workshop,pg_catalog;
create type user_role as enum ('admin','manager','master','client');
create domain title as text check(length(btrim(value)) between 1 and 160);
create domain rubles as numeric(12,2) check(value>=0 and value<'Infinity'::numeric);
create table profiles(id uuid primary key references auth.users(id), name title not null, role user_role not null default 'client', active boolean not null default true);
create table clients(id bigint generated always as identity primary key, profile_id uuid unique references profiles, name title not null, phone text not null default '' check(phone='' or phone ~ '^[+0-9 ()-]{6,24}$'));
create table employees(id bigint generated always as identity primary key, profile_id uuid unique not null references profiles, specialty title not null default 'Ремонт электроники');
create table devices(id bigint generated always as identity primary key, client_id bigint not null references clients, model title not null, category title not null, serial text not null default '' check(length(serial)<=120), unique(id,client_id));
create table services(id bigint generated always as identity primary key, name title not null unique, price rubles not null);
create table spare_parts(id bigint generated always as identity primary key,name title not null unique,price rubles not null,stock int not null check(stock>=0));
create table repair_orders(id bigint generated always as identity (start with 1001) primary key, client_id bigint not null references clients, device_id bigint not null, master_id bigint references employees, issue text not null check(length(btrim(issue)) between 1 and 3000), diagnosis text not null default '' check(length(diagnosis)<=3000),status int not null default 0 check(status between 0 and 8),service_id bigint references services, labor rubles not null default 0, created_at timestamptz not null default now(), version integer not null default 1,foreign key(device_id,client_id) references devices(id,client_id));
create table order_parts(id bigint generated always as identity primary key,order_id bigint not null references repair_orders,part_id bigint not null references spare_parts,name title not null,quantity integer not null check(quantity>0),price rubles not null);
create table payments(id bigint generated always as identity primary key,order_id bigint not null references repair_orders,amount rubles not null check(amount>0),method text not null check(method in ('Карта','Наличные','Перевод')),created_at timestamptz not null default now());
create table status_history(id bigint generated always as identity primary key,order_id bigint not null references repair_orders,status int not null check(status between 0 and 8),created_at timestamptz not null default now());
create table comments(id bigint generated always as identity primary key,order_id bigint not null references repair_orders,author title not null,body text not null check(length(btrim(body)) between 1 and 2000),created_at timestamptz not null default now());
create table audit_logs(id bigint generated always as identity primary key,actor uuid references profiles,action text not null,record_id text,created_at timestamptz not null default now());
create index orders_master on repair_orders(master_id);
create index orders_client on repair_orders(client_id);
create index history_order on status_history(order_id);
create index parts_order on order_parts(order_id);
create index payments_order on payments(order_id);
create function signup() returns trigger language plpgsql security definer set search_path=pg_catalog,workshop,pg_temp as $$
declare n text:=left(coalesce(nullif(btrim(new.raw_user_meta_data->>'name'),''),split_part(new.email,'@',1),'Клиент'),160);
begin insert into profiles(id,name) values(new.id,n); insert into clients(profile_id,name) values(new.id,n); return new; end $$;
create trigger workshop_signup after insert on auth.users for each row execute function signup();
create function my_role() returns user_role language sql stable security definer set search_path=pg_catalog,workshop,pg_temp as $$select role from profiles where id=auth.uid() and active$$;
create function office() returns boolean language sql stable set search_path=pg_catalog,workshop,pg_temp as $$select my_role() in ('admin','manager')$$;
create function allowed_order(c bigint,m bigint) returns boolean language sql stable security definer set search_path=pg_catalog,workshop,pg_temp as $$
select office() or (my_role()='client' and exists(select from clients where id=c and profile_id=auth.uid())) or (my_role()='master' and exists(select from employees where id=m and profile_id=auth.uid()))$$;
create function sees_client(c bigint) returns boolean language sql stable security definer set search_path=pg_catalog,workshop,pg_temp as $$
select office() or (my_role()='client' and exists(select from clients where id=c and profile_id=auth.uid())) or exists(select from repair_orders where client_id=c and allowed_order(client_id,master_id))$$;
create policy profile_read on profiles for select to authenticated using(id=auth.uid() or my_role()='admin' or (office() and role<>'client'));
create policy client_read on clients for select to authenticated using(sees_client(id));
create policy emp_read on employees for select to authenticated using(office() or (my_role()='master' and profile_id=auth.uid()));
create policy device_read on devices for select to authenticated using(office() or (my_role()='client' and sees_client(client_id)) or exists(select from repair_orders o where o.device_id=devices.id));
create policy order_read on repair_orders for select to authenticated using(allowed_order(client_id,master_id));
create policy service_read on services for select to authenticated using(my_role() is not null);
create policy stock_read on spare_parts for select to authenticated using(my_role() in ('admin','manager','master'));
create policy audit_read on audit_logs for select to authenticated using(my_role()='admin');
do $$declare t text; begin
foreach t in array array['payments','comments','status_history','order_parts'] loop
execute format('create policy related_read on %I for select to authenticated using(exists(select from workshop.repair_orders o where o.id=order_id))',t);
end loop;
foreach t in array array['profiles','clients','employees','devices','repair_orders','services','spare_parts','order_parts','payments','status_history','audit_logs','comments'] loop
execute format('alter table %I enable row level security',t);
execute format('grant select on %I to authenticated',t);
end loop; end $$;
create function public.ts_workspace() returns jsonb language plpgsql stable security invoker set search_path=pg_catalog,workshop,pg_temp as $$
declare result jsonb:='{}'; rows jsonb; t text; begin
if my_role() is null then raise exception 'Доступ к системе закрыт'; end if;
foreach t in array array['profiles','clients','employees','devices','repair_orders','services','spare_parts','order_parts','payments','status_history','audit_logs','comments'] loop
execute format('select coalesce(jsonb_agg(to_jsonb(r) order by id),''[]''::jsonb) from workshop.%I r',t) into rows;
result:=result||jsonb_build_object(t,rows); end loop; return result; end $$;
create function need(ok boolean,msg text) returns void language plpgsql as $$begin if ok is not true then raise exception '%',msg; end if; end$$;
create function next_status(s int,target int) returns boolean language sql immutable as $$
select case s when 0 then target in(1,8) when 1 then target in(2,8) when 2 then target in(3,4,5,8) when 3 then target in(4,5,8) when 4 then target in(3,5,8) when 5 then target in(4,6) when 6 then target in(5,7) else false end$$;
create function public.ts_action(op text,d jsonb) returns bigint language plpgsql security definer set search_path=pg_catalog,workshop,pg_temp as $$
declare uid uuid:=auth.uid(); r user_role; o repair_orders; p spare_parts; c bigint; dev bigint; k bigint; target int; q int; total numeric; paid numeric; emp bigint; dest uuid; newrole user_role; rid bigint; svc services;
begin
select role into r from profiles where id=uid and active for share;
perform need(r is not null,'Требуется активная учётная запись');
if op in ('edit_order','status','part','payment','comment') then
select * into o from repair_orders where id=(d->>'order_id')::bigint for update;
perform need(o.id is not null and allowed_order(o.client_id,o.master_id),'Заказ недоступен');
perform need(o.version=(d->>'version')::int,'Заказ изменён. Обновите карточку');
select o.labor+coalesce(sum(quantity*price),0) into total from order_parts where order_id=o.id;
select coalesce(sum(amount),0) into paid from payments where order_id=o.id;
rid:=o.id;
end if;
case op
when 'new_order' then
perform need(r in ('client','admin','manager'),'Нет прав на приём');
if r='client' then select id into c from clients where profile_id=uid; else c:=(d->>'client_id')::bigint; end if;
if nullif(d->>'device_id','') is not null then dev:=(d->>'device_id')::bigint;
else insert into devices(client_id,model,category,serial) values(c,d->>'model',d->>'category',coalesce(d->>'serial','')) returning id into dev; end if;
insert into repair_orders(client_id,device_id,issue) values(c,dev,d->>'issue') returning id into rid;
insert into status_history(order_id,status) values(rid,0);
when 'edit_order' then
perform need(r in ('master','manager','admin') and o.status not in (7,8),'Редактирование закрыто');
if r='master' then update repair_orders set diagnosis=d->>'diagnosis' where id=o.id;
else
emp:=nullif(d->>'master_id','')::bigint;
if emp is not null then
perform 1 from employees e join profiles u on u.id=e.profile_id where e.id=emp and u.role='master' and u.active for share of u;
perform need(found,'Мастер недоступен'); end if;
perform need(emp is not null or o.status not between 2 and 6,'Для этого статуса нужен мастер');
select * into svc from services where id=nullif(d->>'service_id','')::bigint;
perform need(paid<=total-o.labor+case when svc.id is not distinct from o.service_id then o.labor else coalesce(svc.price,0) end,'Стоимость меньше внесённой оплаты');
update repair_orders set issue=d->>'issue',diagnosis=coalesce(d->>'diagnosis',''),master_id=emp,service_id=svc.id,labor=case when svc.id is not distinct from o.service_id then o.labor else coalesce(svc.price,0) end where id=o.id;
end if;
when 'status' then target:=(d->>'status')::int;
perform need(r in ('admin','manager','master') and next_status(o.status,target),'Недопустимый переход');
perform need(r<>'master' or target in (2,3,4,5,6),'Выдачу, приём и отмену оформляет менеджер');
perform need(target not in (2,3,4,5,6) or o.master_id is not null,'Сначала назначьте мастера');
perform need(target<>7 or paid=total,'Осталась задолженность');
perform need(target<>8 or (paid=0 and not exists(select from order_parts where order_id=o.id)),'Отмена невозможна после оплаты или списания деталей');
update repair_orders set status=target where id=o.id;
insert into status_history(order_id,status) values(o.id,target);
when 'part' then
perform need(r in ('admin','manager','master') and o.status between 1 and 5,'Списание недоступно');
q:=(d->>'quantity')::int;
select * into p from spare_parts where id=(d->>'part_id')::bigint for update;
perform need(q>0 and p.stock>=q,'Недостаточный остаток или неверное количество');
update spare_parts set stock=stock-q where id=p.id;
insert into order_parts(order_id,part_id,name,quantity,price) values(o.id,p.id,p.name,q,p.price);
when 'payment' then perform need(office() and o.status not in (7,8) and (d->>'amount')::numeric between 0.01 and total-paid,'Проверьте сумму и остаток к оплате');
insert into payments(order_id,amount,method) values(o.id,(d->>'amount')::numeric,d->>'method');
when 'comment' then
insert into comments(order_id,author,body) select o.id,name,d->>'body' from profiles where id=uid;
when 'client' then perform need(office(),'Нет доступа');
if d ? 'id' then update clients set name=d->>'name',phone=d->>'phone' where id=(d->>'id')::bigint returning id into rid;
else insert into clients(name,phone) values(d->>'name',d->>'phone') returning id into rid; end if;
when 'service','stock' then perform need(office(),'Нет доступа');
if op='service' then
if d ? 'id' then update services set name=d->>'name',price=(d->>'price')::numeric where id=(d->>'id')::bigint returning id into rid;
else insert into services(name,price) values(d->>'name',(d->>'price')::numeric) returning id into rid; end if;
else
if d ? 'id' then update spare_parts set name=d->>'name',price=(d->>'price')::numeric,stock=stock+(d->>'stock')::int where id=(d->>'id')::bigint returning id into rid;
else insert into spare_parts(name,price,stock) values(d->>'name',(d->>'price')::numeric,(d->>'stock')::int) returning id into rid; end if;end if;
when 'delete' then perform need(r='admin','Удаление доступно администратору');
case d->>'table' when 'services' then delete from services where id=(d->>'id')::bigint returning id into rid;
when 'spare_parts' then delete from spare_parts where id=(d->>'id')::bigint returning id into rid;
when 'clients' then delete from clients where id=(d->>'id')::bigint and profile_id is null returning id into rid;
else raise exception 'Удаление запрещено'; end case; perform need(rid is not null,'Запись связана с аккаунтом или отсутствует');
when 'account' then
perform need(r='admin','Управление доступом запрещено'); dest:=(d->>'id')::uuid; newrole:=(d->>'role')::user_role;
perform need(dest<>uid,'Свой доступ изменять нельзя');
perform 1 from profiles where id=dest for update;
perform need(not exists(select from employees e join repair_orders assigned on assigned.master_id=e.id where e.profile_id=dest and assigned.status not in (7,8)) or (newrole='master' and (d->>'active')::boolean),'Переназначьте открытые ремонты');
update profiles set role=newrole,active=(d->>'active')::boolean where id=dest;
perform need(found,'Пользователь не найден');
if newrole<>'client' then insert into employees(profile_id) values(dest) on conflict(profile_id) do nothing; end if;
when 'employee' then perform need(r='admin','Нет доступа'); update employees set specialty=d->>'specialty' where id=(d->>'id')::bigint returning id into rid;
when 'profile' then update profiles set name=d->>'name' where id=uid;
update clients set name=d->>'name', phone=d->>'phone' where profile_id=uid;
else raise exception 'Неизвестная операция'; end case;
if o.id is not null then update repair_orders set version=version+1 where id=o.id;end if;
insert into audit_logs(actor,action,record_id) values(uid,op,coalesce(rid::text,d->>'id',uid::text));
return rid; end $$;
revoke all on all functions in schema workshop from public;
grant execute on function my_role(),office(),allowed_order(bigint,bigint),sees_client(bigint) to authenticated;
revoke all on function public.ts_workspace(),public.ts_action(text,jsonb) from public,anon;
grant execute on function public.ts_workspace(),public.ts_action(text,jsonb) to authenticated;
commit;
