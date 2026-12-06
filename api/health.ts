import type { VercelRequest, VercelResponse } from "@vercel/node";
export default function handler(_req: VercelRequest, res: VercelResponse) { return res.status(200).json({ok:true,service:"trademind-api",version:"0.1.0",timestamp:new Date().toISOString()}); }
