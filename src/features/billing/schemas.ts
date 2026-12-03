import { z } from "zod";

export const startCheckoutSchema = z.object({
  organizationId: z.string().uuid(),
  planKey: z.enum(["pro", "business"]),
  interval: z.enum(["month", "year"]),
});
