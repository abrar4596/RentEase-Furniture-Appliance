import { describe, expect, it } from 'vitest';
import { parseAdminBootstrapConfig } from '../src/utils/admin-bootstrap-config.js';

describe('admin bootstrap configuration', () => {
  it('requires an email and a strong passphrase without using defaults', () => {
    expect(() =>
      parseAdminBootstrapConfig({ email: undefined, password: undefined, name: undefined })
    ).toThrow(/ADMIN_EMAIL.*ADMIN_PASSWORD/);

    expect(() =>
      parseAdminBootstrapConfig({
        email: 'admin@example.com',
        password: 'short',
        name: undefined,
      })
    ).toThrow(/16 to 72 UTF-8 bytes/);
  });

  it('normalizes the email and defaults only the display name', () => {
    expect(
      parseAdminBootstrapConfig({
        email: ' Admin@Example.com ',
        password: 'a unit test passphrase with enough length',
        name: undefined,
      })
    ).toEqual({
      email: 'admin@example.com',
      password: 'a unit test passphrase with enough length',
      name: 'Platform Admin',
    });
  });

  it("rejects passwords that exceed bcrypt's byte limit without disclosing them", () => {
    const password = 'é'.repeat(37);
    let thrown: unknown;

    try {
      parseAdminBootstrapConfig({
        email: 'admin@example.com',
        password,
        name: undefined,
      });
    } catch (error: unknown) {
      thrown = error;
    }

    const message = thrown instanceof Error ? thrown.message : '';
    expect(message).toContain('16 to 72 UTF-8 bytes');
    expect(message).not.toContain(password);
  });
});
