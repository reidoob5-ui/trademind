import { createClient } from "@supabase/supabase-js";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { calculateReadiness } from "../shared/scoring.js";
import type { AssessmentRequest } from "../shared/types.js";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Método não permitido." });
  }
  const authorization = req.headers.authorization;
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return res.status(401).json({ error: "Inicia sessão para guardar a tua avaliação." });
  const url = process.env.SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY;
  if (!url || !anonKey) return res.status(503).json({ error: "A ligação segura à base de dados ainda não está configurada." });

  const supabase = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } }
  });

  try {
    const { data: authData, error: authError } = await supabase.auth.getUser(token);
    if (authError || !authData.user) return res.status(401).json({ error: "Sessão inválida ou expirada. Inicia sessão novamente." });

    const body = (typeof req.body === "string" ? JSON.parse(req.body) : req.body) as AssessmentRequest;
    const result = calculateReadiness(body);
    const userId = authData.user.id;

    const { data: assessment, error: assessmentError } = await supabase
      .from("assessments")
      .insert({
        user_id: userId,
        score: result.score,
        status: result.status,
        methodology_version: result.methodologyVersion,
        answers: body.answers,
        dimensions: result.dimensions,
        explanation: result.explanation
      })
      .select("id")
      .single();
    if (assessmentError || !assessment) throw assessmentError ?? new Error("Não foi possível guardar a avaliação.");

    const answerRows = Object.entries(body.answers).map(([dimension_key, answer]) => ({
      assessment_id: assessment.id, user_id: userId, dimension_key, answer
    }));
    const writes = await Promise.all([
      supabase.from("assessment_answers").insert(answerRows),
      supabase.from("assessment_results").insert({
        assessment_id: assessment.id, user_id: userId, score: result.score,
        status: result.status, dimensions: result.dimensions, blockers: result.blockers,
        explanation: result.explanation, methodology_version: result.methodologyVersion
      }),
      ...(result.blockers.length ? [supabase.from("risk_events").insert(result.blockers.map(blocker_key => ({
        user_id: userId, assessment_id: assessment.id, blocker_key
      })))] : [])
    ]);
    const failed = writes.find(write => write.error);
    if (failed?.error) {
      await supabase.from("assessments").delete().eq("id", assessment.id).eq("user_id", userId);
      throw failed.error;
    }
    return res.status(201).json({ ...result, assessmentId: assessment.id, saved: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível concluir a avaliação.";
    return res.status(400).json({ error: message });
  }
}
