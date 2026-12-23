import {
  backedUp,
  CLOUD_FOLDER,
  DATA_FOLDER,
  daysAgo,
  missing,
  UNMOUNTED_DRIVE_FOLDER,
} from './backup-folders.fixtures';
import { dataProtectionChecklistFor } from './data-protection';

describe('dataProtectionChecklistFor', () => {
  const onlyOnThisComputer = { localFolder: backedUp(DATA_FOLDER, daysAgo(0)), secondFolder: null };
  const withCloudFolder = {
    localFolder: backedUp(DATA_FOLDER, daysAgo(0)),
    secondFolder: backedUp(CLOUD_FOLDER, daysAgo(0)),
  };

  test('starts at one of three with only the encryption done', () => {
    expect(dataProtectionChecklistFor('pending', onlyOnThisComputer)).toEqual({
      steps: { recoveryKeySaved: false, secondFolderAdded: false },
      done: 1,
      total: 3,
      left: 2,
    });
  });

  test('counts a saved recovery key as done', () => {
    expect(dataProtectionChecklistFor('confirmed', onlyOnThisComputer)).toMatchObject({
      steps: { recoveryKeySaved: true, secondFolderAdded: false },
      done: 2,
      left: 1,
    });
  });

  test('counts a chosen second folder as done', () => {
    expect(dataProtectionChecklistFor('pending', withCloudFolder)).toMatchObject({
      steps: { recoveryKeySaved: false, secondFolderAdded: true },
      done: 2,
      left: 1,
    });
  });

  test("counts a second folder that isn't there right now as added", () => {
    const unplugged = {
      localFolder: backedUp(DATA_FOLDER, daysAgo(1)),
      secondFolder: missing(UNMOUNTED_DRIVE_FOLDER),
    };

    expect(dataProtectionChecklistFor('pending', unplugged)?.steps.secondFolderAdded).toBe(true);
  });

  test('goes away once every step is done', () => {
    expect(dataProtectionChecklistFor('confirmed', withCloudFolder)).toBeNull();
  });

  test('stays out of the way where the host keeps no recovery key', () => {
    expect(dataProtectionChecklistFor('none', onlyOnThisComputer)).toBeNull();
  });

  test('waits until both the key and the folders are known', () => {
    expect(dataProtectionChecklistFor(null, onlyOnThisComputer)).toBeNull();
    expect(dataProtectionChecklistFor('pending', null)).toBeNull();
  });
});
