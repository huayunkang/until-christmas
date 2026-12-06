const BEIJING_OFFSET_MS = 8 * 60 * 60 * 1000;

export interface BeijingDateParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  hour: number;
  minute: number;
  second: number;
  formattedDate: string; // YYYY.MM.DD
  dateSeedKey: string; // YYYY-MM-DD
}

export interface CountdownSnapshot {
  nowMs: number;
  beijing: BeijingDateParts;
  targetYear: number;
  targetEpochMs: number;
  remainingMs: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isChristmasDay: boolean;
  isZeroReached: boolean;
  isSimulated: boolean;
}

/**
 * Computes UTC epoch milliseconds for YYYY-MM-DD HH:mm:ss in Beijing Time (UTC+8).
 */
export function beijingToEpochMs(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0
): number {
  return Date.UTC(year, month - 1, day, hour, minute, second) - BEIJING_OFFSET_MS;
}

/**
 * Extracts exact Beijing calendar fields from any UTC epoch millisecond timestamp.
 */
export function getBeijingParts(epochMs: number): BeijingDateParts {
  const shifted = new Date(epochMs + BEIJING_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth() + 1;
  const day = shifted.getUTCDate();
  const hour = shifted.getUTCHours();
  const minute = shifted.getUTCMinutes();
  const second = shifted.getUTCSeconds();

  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');

  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    formattedDate: `${year}.${mm}.${dd}`,
    dateSeedKey: `${year}-${mm}-${dd}`
  };
}

/**
 * Real-time Beijing Countdown Engine with automatic rollover and isolated Debug Time Travel.
 */
export class TimeEngine {
  private simulatedStartEpochMs: number | null = null;
  private simulatedRealAnchorMs = 0;

  /**
   * Returns real system time unless developer debug simulation is explicitly activated.
   */
  public getNowMs(): number {
    if (this.simulatedStartEpochMs !== null) {
      const elapsed = Date.now() - this.simulatedRealAnchorMs;
      return this.simulatedStartEpochMs + elapsed;
    }
    return Date.now();
  }

  public isSimulated(): boolean {
    return this.simulatedStartEpochMs !== null;
  }

  /**
   * Developer debug mode only: simulate a specific Beijing ISO timestamp and let time tick forward naturally from it.
   */
  public setSimulatedTime(isoString: string | null): void {
    if (!isoString) {
      this.simulatedStartEpochMs = null;
      this.simulatedRealAnchorMs = 0;
      return;
    }
    const parsed = Date.parse(isoString);
    if (!Number.isNaN(parsed)) {
      this.simulatedStartEpochMs = parsed;
      this.simulatedRealAnchorMs = Date.now();
    }
  }

  public getSnapshot(): CountdownSnapshot {
    const nowMs = this.getNowMs();
    const beijing = getBeijingParts(nowMs);

    const isChristmasDay = beijing.month === 12 && beijing.day === 25;

    // Default target is 2026-12-25 00:00:00 (UTC+8); if current Beijing date is past Dec 25, roll to next year's Dec 25
    let targetYear = Math.max(2026, beijing.year);
    const christmasStartThisYear = beijingToEpochMs(targetYear, 12, 25, 0, 0, 0);
    const christmasEndThisYear = beijingToEpochMs(targetYear, 12, 26, 0, 0, 0);

    let targetEpochMs = christmasStartThisYear;
    if (nowMs >= christmasEndThisYear) {
      targetYear = beijing.year + 1;
      targetEpochMs = beijingToEpochMs(targetYear, 12, 25, 0, 0, 0);
    }

    const rawDiff = targetEpochMs - nowMs;
    const remainingMs = isChristmasDay || rawDiff <= 0 ? 0 : rawDiff;

    const totalSeconds = Math.floor(remainingMs / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    return {
      nowMs,
      beijing,
      targetYear,
      targetEpochMs,
      remainingMs,
      days,
      hours,
      minutes,
      seconds,
      isChristmasDay,
      isZeroReached: remainingMs === 0,
      isSimulated: this.isSimulated()
    };
  }
}
