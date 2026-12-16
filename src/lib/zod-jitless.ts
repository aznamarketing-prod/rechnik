import { z } from "zod";

// The published site forbids runtime code generation (no 'unsafe-eval'). Zod would otherwise probe
// `new Function`, which the browser reports as a policy violation even though Zod recovers from it.
z.config({ jitless: true });
