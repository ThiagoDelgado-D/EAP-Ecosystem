import { TestBed } from '@angular/core/testing';
import { faker } from '@faker-js/faker';
import { AuthStore } from '@features/auth/application/auth.store';
import { learner } from '@features/recommendation/application/mocks/learner.fixture';

describe('AuthStore', () => {
  test('names a desktop profile without a last name by its first name alone', () => {
    const authStore = TestBed.inject(AuthStore);
    const firstNameOnly = faker.person.firstName();

    authStore.currentUser.set({ ...learner(firstNameOnly), lastName: null });

    expect(authStore.displayName()).toBe(firstNameOnly);
  });
});
