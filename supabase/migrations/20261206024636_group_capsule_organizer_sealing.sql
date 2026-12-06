-- Manual seals belong to the organizer. Deadline settlement uses the existing helper.
create or replace function public.group_capsule_room(p_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.group_capsule_user();
  capsule private.group_capsules;
  card jsonb;
begin
  capsule := private.group_capsule_writer_lock(p_id, me);
  card := private.group_capsule_card(capsule, me);
  return card || jsonb_build_object(
    'invite_code', capsule.invite_code,
    'may_seal', capsule.organizer_id = me and private.group_capsule_writing_error(capsule) is null
  );
end;
$$;

create or replace function public.seal_group_capsule(p_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.group_capsule_user();
  capsule private.group_capsules;
  problem jsonb;
begin
  -- A missing ID and another organizer's ID give the same reply.
  select * into capsule from private.group_capsules
    where id = p_id and organizer_id = me for update;
  if not found then return jsonb_build_object('error', 'seal_forbidden'); end if;
  capsule := private.group_capsule_refresh(capsule);
  if capsule.status = 'cancelled' then return jsonb_build_object('error', 'group_cancelled'); end if;
  problem := private.group_capsule_settle(capsule, true);
  if problem is not null then return problem; end if;
  select * into capsule from private.group_capsules where id = p_id;
  return jsonb_build_object('id', p_id, 'status', capsule.status, 'sealed_at', capsule.sealed_at);
end;
$$;

notify pgrst, 'reload schema';
