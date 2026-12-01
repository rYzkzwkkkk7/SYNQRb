export function todayInZone(zone?: string, now?: Date): string;
export function fromUtcToBusinessTime(timestamp: string | number | Date, zone?: string): { date: string; time: string };
export function wallTimeToUtc(date: string, time: string, zone?: string): Date;
