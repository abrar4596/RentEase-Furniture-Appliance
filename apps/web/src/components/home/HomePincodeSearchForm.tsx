'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search } from 'lucide-react';
import { Button, Input, useToast } from '../ui';

export function HomePincodeSearchForm() {
  const router = useRouter();
  const [testInput, setTestInput] = useState('');
  const [inputError, setInputError] = useState('');
  const { success } = useToast();

  const handleTestSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!testInput.trim()) {
      setInputError('Please enter a valid pincode or city name.');
      return;
    }

    setInputError('');
    success(`Checking catalog for pincode "${testInput}".`, 'Serviceability Query');
    router.push(`/catalog?pincode=${encodeURIComponent(testInput.trim())}`);
  };

  return (
    <form onSubmit={handleTestSubmit} className="mx-auto flex max-w-md gap-2 pt-4">
      <Input
        placeholder="Enter Pincode (e.g. 302001)"
        value={testInput}
        onChange={(event) => {
          setTestInput(event.target.value);
          if (inputError) setInputError('');
        }}
        error={inputError}
        leftAddon={<Search className="h-4 w-4" />}
      />
      <Button type="submit" variant="primary">
        Check
      </Button>
    </form>
  );
}
