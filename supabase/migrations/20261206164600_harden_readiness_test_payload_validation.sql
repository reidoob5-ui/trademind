-- Reject missing, non-array and incomplete payloads before calculating readiness scores.
create or replace function public.submit_readiness_check(p_concentration_answers jsonb, p_anxiety_answers jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user_id uuid := auth.uid();
  v_expected integer[] := array[2,3,1,4,2,3,2,2];
  v_correct integer := 0;
  v_i integer;
  v_value integer;
  v_concentration_score integer;
  v_anxiety_total integer := 0;
  v_anxiety_score integer;
  v_concentration_passed boolean;
  v_anxiety_passed boolean;
  v_check public.readiness_checks%rowtype;
begin
  if v_user_id is null then raise exception 'É necessário iniciar sessão.'; end if;
  if p_concentration_answers is null or jsonb_typeof(p_concentration_answers) is distinct from 'array' then raise exception 'O teste de concentração está incompleto.'; end if;
  if jsonb_array_length(p_concentration_answers) <> 8 then raise exception 'O teste de concentração está incompleto.'; end if;
  if p_anxiety_answers is null or jsonb_typeof(p_anxiety_answers) is distinct from 'array' then raise exception 'O teste de estado emocional está incompleto.'; end if;
  if jsonb_array_length(p_anxiety_answers) <> 8 then raise exception 'O teste de estado emocional está incompleto.'; end if;
  for v_i in 0..7 loop
    if (p_concentration_answers ->> v_i) !~ '^[0-6]$' then raise exception 'Resposta inválida no teste de concentração.'; end if;
    v_value := (p_concentration_answers ->> v_i)::integer;
    if v_value = v_expected[v_i + 1] then v_correct := v_correct + 1; end if;
    if (p_anxiety_answers ->> v_i) !~ '^[0-4]$' then raise exception 'Resposta inválida no teste emocional.'; end if;
    v_anxiety_total := v_anxiety_total + (p_anxiety_answers ->> v_i)::integer;
  end loop;
  v_concentration_score := round(v_correct * 100.0 / 8);
  v_anxiety_score := round(v_anxiety_total * 100.0 / 32);
  v_concentration_passed := v_concentration_score >= 75;
  v_anxiety_passed := v_anxiety_score <= 35;
  insert into public.readiness_checks (user_id, concentration_score, anxiety_score, concentration_passed, anxiety_passed, concentration_answers, anxiety_answers, valid_until)
  values (v_user_id, v_concentration_score, v_anxiety_score, v_concentration_passed, v_anxiety_passed, p_concentration_answers, p_anxiety_answers, now() + interval '12 hours')
  returning * into v_check;
  return jsonb_build_object('id', v_check.id, 'concentration_score', v_concentration_score, 'anxiety_score', v_anxiety_score,
    'concentration_passed', v_concentration_passed, 'anxiety_passed', v_anxiety_passed,
    'both_passed', (v_concentration_passed and v_anxiety_passed), 'valid_until', v_check.valid_until);
end;
$$;
revoke all on function public.submit_readiness_check(jsonb,jsonb) from public, anon;
grant execute on function public.submit_readiness_check(jsonb,jsonb) to authenticated;
