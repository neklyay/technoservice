insert into auth.users(id,email,raw_user_meta_data) values
('00000000-0000-4000-8000-000000000001','admin@example.test','{"name":"Алексей Власов"}'),
('00000000-0000-4000-8000-000000000002','manager@example.test','{"name":"Анна Крылова"}'),
('00000000-0000-4000-8000-000000000003','master@example.test','{"name":"Михаил Белов"}'),
('00000000-0000-4000-8000-000000000004','client@example.test','{"name":"Дарья Павлова"}'),
('00000000-0000-4000-8000-000000000005','engineer@example.test','{"name":"Сергей Зотов"}');
update workshop.profiles set role=case right(id::text,1) when '1' then 'admin' when '2' then 'manager' else 'master' end::workshop.user_role where right(id::text,1)<>'4';
insert into workshop.employees(profile_id,specialty) select id,case role when 'master' then 'Компонентный ремонт' when 'admin' then 'Управление центром' else 'Приём устройств' end from workshop.profiles where role<>'client' order by id;
