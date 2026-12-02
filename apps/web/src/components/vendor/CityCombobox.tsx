'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { filterCities, type ICity } from '@rentease/shared';

interface CityComboboxProps {
  cities: readonly ICity[];
  value: string;
  onChange: (cityId: string) => void;
  disabled?: boolean;
}

export function CityCombobox({ cities, value, onChange, disabled = false }: CityComboboxProps) {
  const inputId = useId();
  const listboxId = `${inputId}-options`;
  const inputRef = useRef<HTMLInputElement>(null);
  const blurTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const selectedCity = cities.find((city) => city.id === value);
  const matchingCities = filterCities(cities, searchText);
  const activeCity = matchingCities[activeIndex];
  const inputValue =
    searchText || (selectedCity ? `${selectedCity.name}, ${selectedCity.state}` : '');

  useEffect(
    () => () => {
      if (blurTimeout.current) clearTimeout(blurTimeout.current);
    },
    []
  );

  const selectCity = (city: ICity) => {
    if (blurTimeout.current) clearTimeout(blurTimeout.current);
    onChange(city.id);
    setSearchText('');
    setIsOpen(false);
    setActiveIndex(-1);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setIsOpen(true);
      setActiveIndex((current) => Math.min(current + 1, matchingCities.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setIsOpen(true);
      setActiveIndex((current) =>
        current < 0 ? matchingCities.length - 1 : Math.max(current - 1, 0)
      );
    } else if (event.key === 'Enter' && isOpen) {
      event.preventDefault();
      const city = activeCity ?? selectedCity ?? matchingCities[0];
      if (city) selectCity(city);
    } else if (event.key === 'Escape') {
      setIsOpen(false);
      setActiveIndex(-1);
    }
  };

  return (
    <div className="relative">
      <label
        htmlFor={inputId}
        className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gray-700"
      >
        Operating City
      </label>
      <input
        ref={inputRef}
        id={inputId}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-activedescendant={isOpen && activeCity ? `${listboxId}-${activeCity.id}` : undefined}
        aria-required="true"
        autoComplete="off"
        disabled={disabled}
        placeholder="Search city or state"
        value={inputValue}
        onFocus={() => {
          if (blurTimeout.current) clearTimeout(blurTimeout.current);
          setIsOpen(true);
          setSearchText('');
          setActiveIndex(matchingCities.findIndex((city) => city.id === value));
          inputRef.current?.select();
        }}
        onChange={(event) => {
          setSearchText(event.target.value);
          setIsOpen(true);
          setActiveIndex(-1);
          onChange('');
        }}
        onBlur={() => {
          blurTimeout.current = setTimeout(() => {
            setIsOpen(false);
            setActiveIndex(-1);
          }, 100);
        }}
        onKeyDown={handleKeyDown}
        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 disabled:cursor-not-allowed disabled:bg-gray-100"
      />
      {isOpen && !disabled && (
        <ul
          id={listboxId}
          role="listbox"
          aria-label="Available operating cities"
          className="absolute z-20 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border border-gray-200 bg-white py-1 shadow-lg"
        >
          {matchingCities.length > 0 ? (
            matchingCities.map((city, index) => (
              <li
                key={city.id}
                id={`${listboxId}-${city.id}`}
                role="option"
                aria-selected={city.id === value}
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => selectCity(city)}
                className={`cursor-pointer px-3 py-2 text-sm ${
                  index === activeIndex ? 'bg-brand-50 text-brand-800' : 'text-gray-800'
                }`}
              >
                {city.name}, {city.state}
              </li>
            ))
          ) : (
            <li
              className="px-3 py-2 text-sm text-gray-500"
              role="option"
              aria-disabled="true"
              aria-selected="false"
            >
              No matching cities.
            </li>
          )}
        </ul>
      )}
      <p className="mt-1 text-xs text-gray-500">Select your primary pilot city hub.</p>
    </div>
  );
}
