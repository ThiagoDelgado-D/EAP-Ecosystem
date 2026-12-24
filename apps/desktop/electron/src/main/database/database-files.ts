export const databaseFiles = (databasePath: string): string[] => [
  databasePath,
  `${databasePath}-wal`,
  `${databasePath}-shm`,
];
