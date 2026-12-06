-- Use a validating trigger and SECURITY INVOKER RPC; no authenticated SECURITY DEFINER endpoint.
create or replace function public.validate_readiness_check()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_expected integer[] := array[2,3,1,4,2,3,2,2];
  v_correct integer := 0;
  v_anxiety_total integer := 0;
  v_i integer;
  v_value integer;
begin
  if auth.uid() is null then raise exception 'É necessário iniciar sessão.'; end if;
  new.user_id := auth.uid();
  if new.concentration_answers is null or jsonb_typeof(new.concentration_answers) is distinct from 'array'
     or jsonb_array_length(new.concentration_answers) <> 8 then raise exception 'O teste de concentração está incompleto.'; end if;
  if new.anxiety_answers is null or jsonb_typeof(new.anxiety_answers) is distinct from 'array'
     or jsonb_array_length(new.anxiety_answers) <> 8 then raise exception 'O teste de estado emocional está incompleto.'; end if;
  for v_i in 0..7 loop
    if (new.concentration_answers ->> v_i) !~ '^[0-6]$' then raise exception 'Resposta inválida no teste de concentração.'; end if;
    v_value := (new.concentration_answers ->> v_i)::integer;
    if v_value = v_expected[v_i + 1] then v_correct := v_correct + 1; end if;
    if (new.anxiety_answers ->> v_i) !~ '^[0-4]$' then raise exception 'Resposta inválida no teste emocional.'; end if;
    v_anxiety_total := v_anxiety_total + (new.anxiety_answers ->> v_i)::integer;
  end loop;
  new.concentration_score := round(v_correct * 100.0 / 8);
  new.anxiety_score := round(v_anxiety_total * 100.0 / 32);
  new.concentration_passed := new.concentration_score >= 75;
  new.anxiety_passed := new.anxiety_score <= 35;
  new.valid_until := now() + interval '12 hours';
  return new;
end;
$$;
drop trigger if exists readiness_check_validate on public.readiness_checks;
create trigger readiness_check_validate before insert on public.readiness_checks for each row execute function public.validate_readiness_check();
drop policy if exists "Users submit own readiness checks" on public.readiness_checks;
create policy "Users submit own readiness checks" on public.readiness_checks for insert to authenticated with check ((select auth.uid()) = user_id);
grant insert on public.readiness_checks to authenticated;

create or replace function public.submit_readiness_check(p_concentration_answers jsonb, p_anxiety_answers jsonb)
returns jsonb language plpgsql set search_path = '' as $$
declare v_check public.readiness_checks%rowtype;
begin
  if auth.uid() is null then raise exception 'É necessário iniciar sessão.'; end if;
  insert into public.readiness_checks (user_id, concentration_answers, anxiety_answers, concentration_score, anxiety_score, concentration_passed, anxiety_passed, valid_until)
  values (auth.uid(), p_concentration_answers, p_anxiety_answers, 0, 0, false, false, now())
  returning * into v_check;
  return jsonb_build_object('id', v_check.id, 'concentration_score', v_check.concentration_score, 'anxiety_score', v_check.anxiety_score,
    'concentration_passed', v_check.concentration_passed, 'anxiety_passed', v_check.anxiety_passed,
    'both_passed', (v_check.concentration_passed and v_check.anxiety_passed), 'valid_until', v_check.valid_until);
end;
$$;
revoke all on function public.submit_readiness_check(jsonb,jsonb) from public, anon;
grant execute on function public.submit_readiness_check(jsonb,jsonb) to authenticated;
revoke all on function public.validate_readiness_check() from public, anon, authenticated;
