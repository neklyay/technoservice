-- Запускать один раз на новой учебной базе, после 001_schema.sql.
begin;
set local search_path=workshop,pg_catalog;
insert into services(name,price) values ('Замена дисплея',3200),('Чистка системы охлаждения',2500),('Замена разъёма питания',1800),('Восстановление питания',4600),('Замена аккумулятора',1500),('Диагностика платы',900);
insert into spare_parts(name,price,stock) values ('Дисплей OLED 6,1″',8600,12),('Аккумулятор Li-ion',2200,18),('Разъём USB-C',450,32),('Комплект термопрокладок',750,16),('Шлейф питания',1200,6);
insert into clients(name,phone) values ('Анна Морозова','+7 000 000-00-01'),('Илья Соколов','+7 000 000-00-02'),('Мария Волкова','+7 000 000-00-03'),('Денис Орлов','+7 000 000-00-04'),('Елена Попова','+7 000 000-00-05'),('Олег Лебедев','+7 000 000-00-06');
do $$declare models text[]:=array['Apple iPhone 13','ASUS Zenbook 14','Sony PlayStation 5','Samsung Galaxy S22','Lenovo IdeaPad 5','Apple iPad Air']; categories text[]:=array['Смартфон','Ноутбук','Консоль','Смартфон','Ноутбук','Планшет']; issues text[]:=array['После падения экран не реагирует на касания','Перегревается при длительной работе','Не включается после перепада напряжения','Быстро разряжается аккумулятор','Повреждён разъём зарядки','Трещина на стекле дисплея']; people bigint[]; masters bigint[]; cust bigint; dev bigint; ord bigint; s integer; idx integer; stamp timestamptz; chosen services; path int[]; step int; seq int;
begin select array_agg(id order by id) into people from clients where profile_id is null;
select array_agg(e.id order by e.id) into masters from employees e join profiles p on p.id=e.profile_id where p.role='master';
for i in 1..48 loop idx:=1+(i-1)%6; cust:=people[idx];
if i=48 and exists(select from clients where profile_id='00000000-0000-4000-8000-000000000004') then select id into cust from clients where profile_id='00000000-0000-4000-8000-000000000004'; end if;
insert into devices(client_id,model,category,serial) values(cust,models[idx],categories[idx],'TS-D'||lpad(i::text,5,'0')) returning id into dev;
s:=case when i<=30 or i in(33,38,43) then 7 else (array[6,1,4,5,2,0,3,5,6])[(i-31)%9+1] end;
if masters is null and s between 2 and 6 then s:=1;end if;
stamp:=now()-((48-i)*3+case when i<=30 then 5 else 0 end)*interval '1 day';
select * into chosen from services order by id offset ((array[1,2,4,5,3,1])[idx]-1) limit 1;
insert into repair_orders(client_id,device_id,master_id,issue,status,service_id,labor,created_at,diagnosis)
values(cust,dev,case when s>=2 then masters[1+(i%coalesce(cardinality(masters),1))] end,issues[idx],s,case when s>=2 then chosen.id end,case when s>=2 then chosen.price else 0 end,stamp,case when s>=3 then 'Неисправность подтверждена при проверке устройства.' else '' end) returning id into ord;
path:=case s when 0 then array[0] when 1 then array[0,1] when 2 then array[0,1,2] when 3 then array[0,1,2,3] when 4 then array[0,1,2,4] when 5 then array[0,1,2,5] when 6 then array[0,1,2,5,6] else array[0,1,2,5,6,7] end;
seq:=0;foreach step in array path loop insert into status_history(order_id,status,created_at) values(ord,step,least(now(),stamp+seq*interval '2 hours')); seq:=seq+1;end loop;
if s=7 then insert into payments(order_id,amount,method,created_at) values(ord,chosen.price,'Карта',stamp+interval '10 hours');end if;
end loop; end $$;
commit;
