-- Fill the December 4–18 gap with existing published questions, prices and Wayposts.
-- Existing slots and plays stay intact. The regular 30-day rule still applies to later automatic fills.
do $recovery$
declare
  first_day constant date := date '2026-12-04';
  last_day constant date := date '2026-12-18';
  system_actor constant uuid := '00000000-0000-0000-0000-000000000000';
  city_id text;
  hunt_day date;
  slot integer;
  quest_type private.quest_type;
  rule private.quest_rules;
  pool_item uuid;
  waypost public.public_capsule_spots;
  original jsonb;
  filled jsonb;
  fill_reason text;
begin
  foreach city_id in array array['taipei', 'hongkong', 'macau', 'singapore'] loop
    -- Match the calendar lock order. Finish acquiring date locks before taking the city lock.
    for offset_day in 0..last_day-first_day loop
      perform pg_advisory_xact_lock(private.todays_hunt_date_key(city_id, first_day + offset_day));
    end loop;
    perform private.todays_hunt_lock(city_id);

    for offset_day in 0..last_day-first_day loop
      hunt_day := first_day + offset_day;
      original := private.todays_hunt_slots(city_id, hunt_day, array[1, 2, 3]);
      if not exists (select 1 from jsonb_each_text(original) where value is null) then
        continue;
      end if;
      if exists (select 1 from private.todays_hunt_plays where city = city_id and hunt_date = hunt_day) then
        raise exception 'Incomplete Today''s Hunt already has plays in % on %', city_id, hunt_day;
      end if;

      fill_reason := private.todays_hunt_fill(city_id, hunt_day);
      if fill_reason in ('recent_question', 'recent_price') then
        for slot in 1..3 loop
          if original->>slot::text is not null then
            continue;
          end if;
          quest_type := (array['question', 'price', 'catch']::private.quest_type[])[slot];

          if quest_type = 'catch' then
            select w.* into strict waypost
            from public.public_capsule_spots w
            cross join private.todays_hunt_center(city_id) c
            where w.kind = 'common' and w.game_enabled and w.hidden_at is null
              and public.distance_m(c.lat, c.lng, w.lat, w.lng) <= 1500
            order by md5(city_id || ':' || (hunt_day - date '2000-01-01') || ':' || w.id), w.id
            limit 1;
            rule := null;
            rule.type := 'catch';
            rule.location_lat := waypost.lat;
            rule.location_lng := waypost.lng;
            rule.name_zh := waypost.name_zh;
            rule.name_en := waypost.name_en;
            rule.catch_count := 3;
          else
            -- Prefer unused items, then the greatest separation from every existing booking.
            select p.id into strict pool_item
            from private.todays_hunt_pool(city_id) p
            where p.type = quest_type::text
            order by (
              select min(abs(s.hunt_date - hunt_day))
              from private.todays_hunt_schedule s
              join private.quest_rules r on r.id = s.quest_id
              where s.city = city_id and r.pool_id = p.id
            ) desc nulls first, p.id
            limit 1;
            rule := private.quest_rule_from_pool(pool_item, quest_type);
          end if;

          rule.id := gen_random_uuid();
          insert into private.quest_rules select rule.*;
          insert into private.todays_hunt_schedule values (city_id, hunt_day, slot, rule.id);
        end loop;
      elsif fill_reason is not null then
        raise exception 'Cannot fill Today''s Hunt in % on %: %', city_id, hunt_day, fill_reason;
      end if;

      filled := private.todays_hunt_slots(city_id, hunt_day, array[1, 2, 3]);
      insert into private.admin_actions (actor, actor_snapshot, action, target_type, target_id, target_label, before, after, note)
      values (system_actor, jsonb_build_object('id', system_actor, 'name', 'Today''s Hunt migration', 'avatar', null),
        'todays_hunt.set', 'todays_hunt', city_id || '/' || to_char(hunt_day, 'YYYY-MM-DD'),
        city_id || ' ' || to_char(hunt_day, 'YYYY-MM-DD'), original, filled,
        '20261204003432: fill empty slots from the published pool');
    end loop;
  end loop;
end;
$recovery$;
