import { faker, fakerES } from '@faker-js/faker';
import { fullName } from './full-name';

const spanishFirstNames = Object.values(fakerES.rawDefinitions.person?.first_name ?? {}).flat();
const spanishLastNames = Object.values(fakerES.rawDefinitions.person?.last_name ?? {}).flat();

const accentedFirstName = (): string =>
  faker.helpers.arrayElement(spanishFirstNames.filter((name) => /[áéíóú]/.test(name)));
const multiWordFirstName = (): string =>
  faker.helpers.arrayElement(spanishFirstNames.filter((name) => name.includes(' ')));
const lastNameWithEnye = (): string =>
  faker.helpers.arrayElement(spanishLastNames.filter((name) => name.includes('ñ')));

describe('fullName', () => {
  test('shows only the first name when the last name is empty', () => {
    const firstNameOnly = accentedFirstName();

    expect(fullName(firstNameOnly, '')).toBe(firstNameOnly);
  });

  test('shows only the first name when the last name is null', () => {
    const firstNameOnly = multiWordFirstName();

    expect(fullName(firstNameOnly, null)).toBe(firstNameOnly);
  });

  test('shows only the first name when there is no last name at all', () => {
    const firstNameOnly = faker.person.firstName();

    expect(fullName(firstNameOnly)).toBe(firstNameOnly);
  });

  test('shows only the first name when the last name is blank', () => {
    const firstNameOnly = accentedFirstName();

    expect(fullName(firstNameOnly, '   ')).toBe(firstNameOnly);
  });

  test('joins the first and last name with a single space', () => {
    const firstName = multiWordFirstName();
    const lastName = lastNameWithEnye();

    expect(fullName(firstName, lastName)).toBe(`${firstName} ${lastName}`);
  });
});
