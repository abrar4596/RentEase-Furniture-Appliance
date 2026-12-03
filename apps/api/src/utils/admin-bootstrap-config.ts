import { z } from 'zod';

const adminBootstrapSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z
    .string()
    .min(16, 'Must be at least 16 characters')
    .refine((value) => value.trim().length >= 16, 'Must not be whitespace padding')
    .refine(
      (value) => Buffer.byteLength(value, 'utf8') <= 72,
      "Must not exceed bcrypt's 72-byte input limit"
    ),
  name: z.string().trim().min(1).default('Platform Admin'),
});

export type AdminBootstrapConfig = z.infer<typeof adminBootstrapSchema>;

export function parseAdminBootstrapConfig(input: {
  email: string | undefined;
  password: string | undefined;
  name: string | undefined;
}): AdminBootstrapConfig {
  const result = adminBootstrapSchema.safeParse({
    email: input.email,
    password: input.password,
    name: input.name,
  });

  if (!result.success) {
    throw new Error(
      'Set ADMIN_EMAIL to a valid address and ADMIN_PASSWORD to a strong passphrase of 16 to 72 UTF-8 bytes.'
    );
  }

  return result.data;
}
