export interface RateLimitInput {
    key: string;
    limit: number;
    windowSeconds: number;
}

export type RateLimitResult =
    | {
          allowed: true;
          remaining: number;
      }
    | {
          allowed: false;
          remaining: 0;
          retryAfterSeconds: number;
      };

export interface RateLimiter {
    consume(input: RateLimitInput): Promise<RateLimitResult>;
}
