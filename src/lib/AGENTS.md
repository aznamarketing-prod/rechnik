# src/lib rules
- Security headers come from src/lib/security-headers.ts via src/server.ts, for published hosts only; the policy allows no third-party origin and no unsafe-eval (zod runs jitless). Rule files served from asset storage are pinned in src/lib/kosit/pinned-asset.ts. Why: the editor frames previews; storage sits outside the reviewed bundle.
