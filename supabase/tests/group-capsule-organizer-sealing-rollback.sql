-- Run after installing the organizer rule in a transaction, then roll it back.
do $test$
declare
  organizer uuid := gen_random_uuid();
  writer uuid := gen_random_uuid();
  recipient uuid := gen_random_uuid();
  stranger uuid := gen_random_uuid();
  one uuid;
  many uuid;
  automatic uuid;
  empty uuid;
  deadline timestamptz := clock_timestamp() + interval '1 hour';
  opening timestamptz := deadline + interval '1 day';
  target uuid;
  room jsonb;
begin
  insert into auth.users(id) values (organizer), (writer), (recipient), (stranger);
  insert into public.profiles(id,name) values
    (organizer,'Sealing rollback organizer'), (writer,'Sealing rollback writer'),
    (recipient,'Sealing rollback recipient'), (stranger,'Sealing rollback stranger')
    on conflict (id) do nothing;
  insert into public.friendships(user_id,friend_id) values (organizer,writer), (organizer,recipient);
  perform set_config('request.jwt.claim.sub', organizer::text, true);
  one := (public.create_group_capsule('Sealing n→1','dome',opening,deadline,recipient,array[writer],'Letter')->>'id')::uuid;
  many := (public.create_group_capsule('Sealing n→n','dome',opening,deadline,null,array[writer],'Letter')->>'id')::uuid;
  automatic := (public.create_group_capsule('Deadline seal','dome',opening,deadline,null,array[writer],'Letter')->>'id')::uuid;
  empty := (public.create_group_capsule('Deadline cancel','dome',opening,deadline,null,array[writer])->>'id')::uuid;

  foreach target in array array[one,many] loop
    perform set_config('request.jwt.claim.sub', writer::text, true);
    perform public.write_group_capsule_page(target,'Writer letter');
    if public.group_capsule_room(target) -> 'may_seal' is distinct from 'false'::jsonb
       or public.seal_group_capsule(target) ->> 'error' is distinct from 'seal_forbidden' then
      raise exception 'joined writer can seal %', target;
    end if;
    perform set_config('request.jwt.claim.sub', stranger::text, true);
    if public.seal_group_capsule(target) ->> 'error' is distinct from 'seal_forbidden'
       or public.seal_group_capsule(gen_random_uuid()) ->> 'error' is distinct from 'seal_forbidden' then
      raise exception 'stranger can seal or distinguish a room %', target;
    end if;
    perform set_config('request.jwt.claim.sub', organizer::text, true);
    if public.group_capsule_room(target) -> 'may_seal' is distinct from 'true'::jsonb
       or public.seal_group_capsule(target) ->> 'status' is distinct from 'sealed' then
      raise exception 'organizer cannot seal %', target;
    end if;
    if public.group_capsule_room(target) -> 'may_seal' is distinct from 'false'::jsonb then
      raise exception 'sealed capsule offers another seal';
    end if;
  end loop;

  update private.group_capsules set writing_deadline=clock_timestamp()-interval '1 second'
    where id in (automatic,empty);
  perform set_config('request.jwt.claim.sub', writer::text, true);
  room := public.group_capsule_room(automatic);
  if room ->> 'status' is distinct from 'sealed'
     or room -> 'may_seal' is distinct from 'false'::jsonb
     or room ->> 'sealed_at' is distinct from room ->> 'writing_deadline' then
    raise exception 'automatic deadline seal changed';
  end if;
  if public.group_capsule_room(empty) ->> 'status' is distinct from 'cancelled' then
    raise exception 'automatic deadline cancellation changed';
  end if;
end $test$;
