import {
  HttpException,
  Inject,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import type { RequestWithIdentity } from "../identity/request.context";
import { RateLimitService } from "./rate-limit.service";

export const WRITES_PER_MINUTE = 60;

/**
 * Caps state-changing requests per signed-in user across all instances. Runs
 * after the AuthGuard; anonymous requests are covered by the address limit.
 */
@Injectable()
export class WriteRateLimitGuard implements CanActivate {
  constructor(@Inject(RateLimitService) private readonly rateLimit: RateLimitService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType<string>() !== "http") {
      return true;
    }
    const request = context.switchToHttp().getRequest<RequestWithIdentity>();
    if (request.method === "GET" || request.method === "HEAD" || !request.identity) {
      return true;
    }
    const allowed = await this.rateLimit.consume(
      `write:${request.identity.supabase.id}`,
      WRITES_PER_MINUTE,
      60,
    );
    if (!allowed) {
      throw new HttpException(
        { code: "RATE_LIMITED", message: "too many requests, try again in a minute" },
        429,
      );
    }
    return true;
  }
}
