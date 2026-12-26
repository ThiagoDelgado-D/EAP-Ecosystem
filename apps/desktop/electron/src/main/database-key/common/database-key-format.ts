const DATABASE_KEY_PATTERN = /^[0-9a-f]{64}$/;

export const isDatabaseKey = (value: string): boolean =>
  DATABASE_KEY_PATTERN.test(value);
