insert into auth.users (id,email,raw_user_meta_data) values
 ('11111111-1111-1111-1111-111111111111','ana@t.com','{"apelido":"Ana","aceite_termos":true}'),
 ('22222222-2222-2222-2222-222222222222','bia@t.com','{"apelido":"Bia","aceite_termos":true}'),
 ('33333333-3333-3333-3333-333333333333','mod@t.com','{"apelido":"Moderadora","aceite_termos":true}'),
 ('44444444-4444-4444-4444-444444444444','robo@t.com','{"apelido":"Robo","aceite_termos":true}');
update public.perfis set moderadora = true where id = '33333333-3333-3333-3333-333333333333';
