import type { ICity } from '../types/vendor.js';

export function filterCities<TCity extends Pick<ICity, 'name' | 'state'>>(
  cities: readonly TCity[],
  query: string,
  limit = 12
): TCity[] {
  const normalizedQuery = query.trim().toLowerCase();
  const matchingCities = normalizedQuery
    ? cities.filter(
        ({ name, state }) =>
          name.toLowerCase().includes(normalizedQuery) ||
          state.toLowerCase().includes(normalizedQuery)
      )
    : [...cities];

  return matchingCities
    .sort((left, right) => {
      const score = (city: TCity): number => {
        const name = city.name.toLowerCase();
        const state = city.state.toLowerCase();
        if (name.startsWith(normalizedQuery)) return 0;
        if (state.startsWith(normalizedQuery)) return 1;
        return 2;
      };

      return score(left) - score(right) || left.name.localeCompare(right.name);
    })
    .slice(0, Math.max(0, limit));
}
