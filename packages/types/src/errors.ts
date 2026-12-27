import { z } from "zod";

/**
 * RFC 7807 problem-details contract used by every API error response.
 * Api-design standard: all errors share this shape, carry a machine-readable
 * code, and correlate with the `x-request-id` response header and server logs.
 */

export const problemDetailsSchema = z.object({
  /** URI reference identifying the problem type; "about:blank" when unspecified. */
  type: z.string().min(1).default("about:blank"),
  /** Short, human-readable summary of the problem type. */
  title: z.string().min(1),
  /** The HTTP status code. */
  status: z.number().int().positive(),
  /** Human-readable explanation specific to this occurrence. */
  detail: z.string().optional(),
  /** URI reference of the occurrence; the request path. */
  instance: z.string().optional(),
  /** Workforce-specific machine-readable code, e.g. SHIFT_FULL. */
  code: z.string().min(1).optional(),
  /** Correlates with the x-request-id response header and the structured logs. */
  requestId: z.string().min(1),
  /** Field-level validation issues, when the problem is a validation failure. */
  errors: z
    .array(
      z.object({
        field: z.string().min(1),
        issue: z.string().min(1),
      }),
    )
    .optional(),
});

export type ProblemDetails = z.infer<typeof problemDetailsSchema>;

/** Content type for problem-details responses (RFC 7807). */
export const PROBLEM_CONTENT_TYPE = "application/problem+json";
