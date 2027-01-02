export function positiveIntegerSetting(name: string, fallback: number): number {
  const value = process.env[name];
  if (value === undefined) return fallback;
  const parsed = Number(value);
  if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(parsed) || parsed > 2147483647) {
    throw new Error(`${name} must be a positive 32-bit integer`);
  }
  return parsed;
}
