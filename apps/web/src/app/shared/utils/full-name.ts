export function fullName(firstName: string, lastName?: string | null): string {
  return [firstName, lastName]
    .map((part) => part?.trim())
    .filter((part) => !!part)
    .join(' ');
}
