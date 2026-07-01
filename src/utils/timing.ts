/**
 * Lightweight phase-timing utility for download request profiling.
 *
 * Usage:
 *   const timer = new RequestTimer(userId, url);
 *   timer.phaseStart("download");
 *   ... work ...
 *   timer.phaseEnd("download");
 *   timer.logSummary(logger);
 */
export class RequestTimer {
  private readonly userId: number;
  private readonly url: string;
  private readonly requestStart: number;
  private readonly phases: Map<string, { start: number; end?: number }> =
    new Map();
  private retryCount = 0;
  private errors: { phase: string; message: string; at: number }[] = [];

  constructor(userId: number, url: string) {
    this.userId = userId;
    this.url = url;
    this.requestStart = performance.now();
  }

  phaseStart(name: string): void {
    this.phases.set(name, { start: performance.now() });
  }

  phaseEnd(name: string): number {
    const phase = this.phases.get(name);
    if (!phase) return 0;
    phase.end = performance.now();
    return phase.end - phase.start;
  }

  recordRetry(): void {
    this.retryCount++;
  }

  recordError(phase: string, message: string): void {
    this.errors.push({ phase, message, at: performance.now() });
  }

  /** Returns phase durations in ms (only completed phases). */
  getTimings(): Record<string, number> {
    const result: Record<string, number> = {};
    for (const [name, p] of this.phases) {
      if (p.end !== undefined) {
        result[name] = Math.round(p.end - p.start);
      }
    }
    return result;
  }

  getTotalMs(): number {
    return Math.round(performance.now() - this.requestStart);
  }

  /** Build a structured object suitable for pino.info / pino.warn. */
  buildLogObject(): Record<string, unknown> {
    const timings = this.getTimings();
    return {
      userId: this.userId,
      url: this.url,
      timings,
      totalMs: this.getTotalMs(),
      retryCount: this.retryCount,
      errors: this.errors.length > 0 ? this.errors : undefined,
    };
  }

  /** Convenience — emits a pino log at the requested level. */
  logSummary(
    logFn: (obj: Record<string, unknown>, msg: string) => void,
    level: "info" | "warn" | "error" = "info"
  ): void {
    const data = this.buildLogObject();
    const msg = `Download request completed in ${data.totalMs}ms`;
    logFn(data, msg);
  }
}
