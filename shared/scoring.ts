import type { AssessmentAnswers, AssessmentRequest, AssessmentResult, BlockerKey, DimensionKey } from "./types.js";
export const METHODOLOGY_VERSION = "0.1.0";
export const DIMENSIONS: {key:DimensionKey;label:string;weight:number;question:string}[] = [
{key:"emotionalBalance",label:"Equilíbrio emocional",weight:.20,question:"Como está o teu equilíbrio emocional neste momento?"},
{key:"physicalCondition",label:"Condição física",weight:.15,question:"Como está a tua energia física?"},
{key:"sleepRecovery",label:"Sono e recuperação",weight:.10,question:"Como avalias o teu descanso nas últimas 24 horas?"},
{key:"concentration",label:"Concentração",weight:.15,question:"Consegues manter a atenção sem te distraíres?"},
{key:"discipline",label:"Disciplina e autocontrolo",weight:.15,question:"Consegues respeitar o teu plano e aceitar não operar?"},
{key:"externalPressure",label:"Pressões externas",weight:.10,question:"As preocupações externas estão a afetar as tuas decisões?"},
{key:"strategicPreparation",label:"Preparação estratégica",weight:.15,question:"Tens um plano claro e limites de risco definidos para a sessão?"}
];
const BLOCKER_LABELS:Record<BlockerKey,string>={impaired_by_substance:"Possível influência de álcool ou outra substância",dangerous_sleepiness:"Sonolência ou fadiga que pode comprometer decisões",revenge_trading:"Vontade intensa de recuperar perdas imediatamente",unable_to_focus:"Dificuldade significativa em manter a atenção"};
function isValidAnswer(v:unknown):v is number{return typeof v==="number"&&Number.isInteger(v)&&v>=0&&v<=4;}
export function calculateReadiness(input:AssessmentRequest):AssessmentResult{
 const keys=DIMENSIONS.map(d=>d.key), answers=input?.answers as AssessmentAnswers|undefined;
 if(!answers||keys.some(k=>!isValidAnswer(answers[k])))throw new Error("Responde a todas as dimensões usando valores entre 0 e 4.");
 const dimensions=Object.fromEntries(DIMENSIONS.map(d=>[d.key,Math.round(answers[d.key]/4*100)])) as Record<DimensionKey,number>;
 const score=Math.round(DIMENSIONS.reduce((t,d)=>t+dimensions[d.key]*d.weight,0));
 const rawBlockers:unknown[] = Array.isArray(input?.blockers) ? input.blockers : [];
 const blockers=[...new Set(rawBlockers)].filter((k):k is BlockerKey=>typeof k==="string"&&Object.prototype.hasOwnProperty.call(BLOCKER_LABELS,k));
 if(blockers.length)return {score,status:"blocked",label:"Não operar agora",dimensions,blockers,explanation:"Foi identificado um fator que pode comprometer a tua capacidade de decisão. A pontuação não substitui este alerta. Faz uma pausa e reavalia quando estiveres em melhores condições.",methodologyVersion:METHODOLOGY_VERSION};
 if(score>=85)return {score,status:"favorable",label:"Condições favoráveis",dimensions,blockers,explanation:"As tuas respostas indicam boas condições pessoais neste momento. Mantém os limites de risco e confirma separadamente se o mercado oferece uma oportunidade adequada.",methodologyVersion:METHODOLOGY_VERSION};
 if(score>=65)return {score,status:"conditional",label:"Prontidão condicionada",dimensions,blockers,explanation:"Há condições razoáveis, mas também pontos a melhorar. Considera reduzir a exposição, simplificar o plano ou fazer uma pausa antes de decidir.",methodologyVersion:METHODOLOGY_VERSION};
 return {score,status:"unfavorable",label:"Não operar neste momento",dimensions,blockers,explanation:"As respostas indicam que talvez não seja um bom momento para operar. Prioriza recuperação, clareza e revisão do plano. Não precisas de operar em todas as sessões.",methodologyVersion:METHODOLOGY_VERSION};
}
export {BLOCKER_LABELS};
