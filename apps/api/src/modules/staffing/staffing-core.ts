import { HttpException } from "@nestjs/common";

export const STAFFING_CODES = {
  ORDER_NOT_FOUND: "ORDER_NOT_FOUND",
  NOT_QUOTED: "NOT_QUOTED",
  ALREADY_DECIDED: "ALREADY_DECIDED",
  NOT_YOURS: "NOT_YOURS",
  NO_REPLACEMENT: "NO_REPLACEMENT",
} as const;

export function staffingProblem(status: number, code: string, message: string): HttpException {
  return new HttpException({ code, message }, status);
}

/** The managed staffing fee: 25% on top of pay (tune at Gate G4). */
export const STAFFING_FEE_NUMERATOR = 25n;
export const STAFFING_FEE_DENOMINATOR = 100n;

export const REPLACEMENT_TASK_TYPE = "staffing.replacement";
