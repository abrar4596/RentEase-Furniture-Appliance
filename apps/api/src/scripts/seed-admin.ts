import bcrypt from 'bcryptjs';
import { USER_ROLES } from '@rentease/shared';
import { User } from '../models/user.model.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { logger } from '../utils/logger.js';
import { parseAdminBootstrapConfig } from '../utils/admin-bootstrap-config.js';

async function seedAdmin(): Promise<void> {
  const { email: adminEmail, password: adminPassword, name: adminName } =
    parseAdminBootstrapConfig({
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
      name: process.env.ADMIN_NAME,
    });

  try {
    await connectDatabase();

    const existingAdmin = await User.findOne({ email: adminEmail });
    if (existingAdmin) {
      if (existingAdmin.role !== USER_ROLES.ADMIN) {
        throw new Error('ADMIN_EMAIL already belongs to a non-admin account.');
      }

      logger.info({ email: adminEmail }, 'Platform Admin already exists. No action required.');
      return;
    }

    const passwordHash = await bcrypt.hash(adminPassword, 12);
    const admin = await User.create({
      email: adminEmail,
      name: adminName,
      passwordHash,
      role: USER_ROLES.ADMIN,
      status: 'active',
      authProviders: [{ provider: 'local' }],
    });

    logger.info(
      { id: admin._id.toString(), email: admin.email, role: admin.role },
      '✔ Platform Admin successfully seeded via CLI.'
    );
  } catch (error) {
    logger.error({ err: error }, 'Failed to seed Platform Admin');
    process.exitCode = 1;
  } finally {
    await disconnectDatabase();
  }
}

seedAdmin().catch((err) => {
  logger.error({ err }, 'Fatal admin seed failure');
  process.exitCode = 1;
});
