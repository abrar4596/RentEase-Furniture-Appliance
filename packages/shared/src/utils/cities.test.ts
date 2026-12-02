import { describe, expect, it } from 'vitest';
import { INDIAN_CITY_DIRECTORY } from '../constants/indian-cities.js';
import { filterCities } from './cities.js';

const cities = [
  { id: 'jaipur', name: 'Jaipur', state: 'Rajasthan' },
  { id: 'rewa', name: 'Rewa', state: 'Madhya Pradesh' },
  { id: 'satna', name: 'Satna', state: 'Madhya Pradesh' },
  { id: 'jabalpur', name: 'Jabalpur', state: 'Madhya Pradesh' },
  { id: 'lucknow', name: 'Lucknow', state: 'Uttar Pradesh' },
];

describe('filterCities', () => {
  it('matches city names without case sensitivity', () => {
    expect(filterCities(cities, 'rEwA').map(({ id }) => id)).toEqual(['rewa']);
  });

  it('matches state names and returns matching cities', () => {
    expect(filterCities(cities, 'madhya pradesh').map(({ id }) => id)).toEqual([
      'jabalpur',
      'rewa',
      'satna',
    ]);
  });

  it('shows a bounded list when no search is entered', () => {
    expect(filterCities(cities, '', 2)).toHaveLength(2);
  });

  it('finds the requested Indian regional hubs by city or state', () => {
    const rewaMatches = filterCities(INDIAN_CITY_DIRECTORY, 'rewa');
    const stateMatches = filterCities(INDIAN_CITY_DIRECTORY, 'madhya pradesh');

    expect(rewaMatches.map(({ name }) => name)).toContain('Rewa');
    expect(stateMatches.map(({ name }) => name)).toEqual(
      expect.arrayContaining(['Bhopal', 'Gwalior', 'Indore', 'Jabalpur', 'Rewa', 'Satna'])
    );
  });

  it('keeps city names unique and directory pincodes valid', () => {
    const cityNames = INDIAN_CITY_DIRECTORY.map(({ name }) => name);

    expect(new Set(cityNames).size).toBe(cityNames.length);
    expect(
      INDIAN_CITY_DIRECTORY.every((city) =>
        city.pincodes.every((pincode) => /^[1-9]\d{5}$/.test(pincode))
      )
    ).toBe(true);
  });
});
