import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { logger } from '../utils/logger.js';
import bcrypt from 'bcryptjs';
import { City } from '../models/city.model.js';
import { User } from '../models/user.model.js';
import { VendorProfile } from '../models/vendor.model.js';
import { Product } from '../models/product.model.js';
import {
  PRODUCT_CATEGORIES,
  PRODUCT_CONDITIONS,
  PRODUCT_STATUSES,
  FURNITURE_SUBCATEGORIES,
  APPLIANCE_SUBCATEGORIES,
  USER_ROLES,
  VENDOR_STATUSES,
} from '@rentease/shared';

async function seedDatabase(): Promise<void> {
  logger.info('Starting RentEase database seed script...');

  try {
    if (process.env.NODE_ENV === 'production' && process.env.DEMO_SEED === 'true') {
      throw new Error('Demo data seeding is disabled when NODE_ENV=production');
    }

    await connectDatabase();
    logger.info('Database connected. Ensuring requested demo seed data when enabled.');

    if (process.env.DEMO_SEED === 'true') {
      const existingProductCount = await Product.countDocuments();
      if (existingProductCount > 0) {
        logger.info(
          { existingProductCount },
          'Demo seed skipped because the product collection is not empty'
        );
        return;
      }

      const password = process.env.DEMO_PASSWORD;
      if (!password) throw new Error('DEMO_PASSWORD is required when DEMO_SEED=true');

      const jaipurPincodes = ['302001', '302002', '302017', '302020'];
      const city = await City.findOneAndUpdate(
        { name: 'Jaipur' },
        {
          $setOnInsert: {
            state: 'Rajasthan',
            pincodes: jaipurPincodes,
            isActive: true,
          },
        },
        { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
      );

      const demoUsers = [
        {
          email: 'demo.vendor@rentease.test',
          name: 'Aarav Sharma',
          phone: '9876543210',
          role: USER_ROLES.VENDOR,
        },
        {
          email: 'riya.mehta@rentease.test',
          name: 'Riya Mehta',
          phone: '9000000011',
          role: USER_ROLES.RENTER,
        },
        {
          email: 'kabir.joshi@rentease.test',
          name: 'Kabir Joshi',
          phone: '9000000012',
          role: USER_ROLES.RENTER,
        },
        {
          email: 'ananya.rao@rentease.test',
          name: 'Ananya Rao',
          phone: '9000000013',
          role: USER_ROLES.RENTER,
        },
      ] as const;
      const passwordHash = await bcrypt.hash(password, 12);

      for (const user of demoUsers) {
        await User.findOneAndUpdate(
          { email: user.email },
          {
            $setOnInsert: {
              ...user,
              passwordHash,
              status: 'active',
              authProviders: [{ provider: 'local', providerId: user.email }],
            },
          },
          { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
        );
      }

      const vendorUser = await User.findOne({ email: 'demo.vendor@rentease.test' });
      if (!vendorUser) throw new Error('Failed to ensure the demo vendor user exists');

      const vendor = await VendorProfile.findOneAndUpdate(
        { userId: vendorUser._id },
        {
          $setOnInsert: {
            businessName: 'Demo Jaipur Rentals',
            contactPhone: '9876543210',
            cityId: city._id,
            servicePincodes: city.pincodes,
            verificationStatus: VENDOR_STATUSES.APPROVED,
          },
        },
        { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
      );

      const demoProducts = [
        {
          title: 'Compact Study Table',
          subcategory: FURNITURE_SUBCATEGORIES[2],
          category: PRODUCT_CATEGORIES.FURNITURE,
          description: 'A compact study table suitable for student and work-from-home rooms.',
          specs: { brand: 'Demo', material: 'Engineered wood', dimensions: '90 x 50 cm' },
          stockCount: 3,
          securityDepositPaise: 200000,
          tenureTiers: [
            { tenureMonths: 1, monthlyRentPaise: 70000 },
            { tenureMonths: 3, monthlyRentPaise: 65000 },
            { tenureMonths: 6, monthlyRentPaise: 60000 },
            { tenureMonths: 12, monthlyRentPaise: 55000 },
          ],
        },
        {
          title: 'Single Door Refrigerator',
          subcategory: APPLIANCE_SUBCATEGORIES[0],
          category: PRODUCT_CATEGORIES.APPLIANCES,
          description: 'A 190 litre single-door refrigerator for a small household.',
          specs: { brand: 'Demo', capacity: '190 L', energyRating: '3 star' },
          stockCount: 2,
          securityDepositPaise: 300000,
          tenureTiers: [
            { tenureMonths: 1, monthlyRentPaise: 140000 },
            { tenureMonths: 3, monthlyRentPaise: 130000 },
            { tenureMonths: 6, monthlyRentPaise: 120000 },
            { tenureMonths: 12, monthlyRentPaise: 110000 },
          ],
        },
        {
          title: 'Queen Bed with Mattress',
          subcategory: FURNITURE_SUBCATEGORIES[0],
          category: PRODUCT_CATEGORIES.FURNITURE,
          description: 'A sturdy queen-size bed frame with a comfortable foam mattress.',
          specs: { brand: 'Demo', size: 'Queen', material: 'Solid wood' },
          stockCount: 2,
          securityDepositPaise: 400000,
          tenureTiers: [
            { tenureMonths: 1, monthlyRentPaise: 180000 },
            { tenureMonths: 3, monthlyRentPaise: 170000 },
            { tenureMonths: 6, monthlyRentPaise: 160000 },
            { tenureMonths: 12, monthlyRentPaise: 150000 },
          ],
        },
        {
          title: 'Three-Seater Fabric Sofa',
          subcategory: FURNITURE_SUBCATEGORIES[1],
          category: PRODUCT_CATEGORIES.FURNITURE,
          description: 'A comfortable three-seater sofa in a neutral, easy-to-match fabric.',
          specs: { brand: 'Demo', seating: '3 seater', upholstery: 'Polyester fabric' },
          stockCount: 2,
          securityDepositPaise: 350000,
          tenureTiers: [
            { tenureMonths: 1, monthlyRentPaise: 200000 },
            { tenureMonths: 3, monthlyRentPaise: 190000 },
            { tenureMonths: 6, monthlyRentPaise: 180000 },
            { tenureMonths: 12, monthlyRentPaise: 170000 },
          ],
        },
        {
          title: 'Front-Load Washing Machine',
          subcategory: APPLIANCE_SUBCATEGORIES[1],
          category: PRODUCT_CATEGORIES.APPLIANCES,
          description: 'A 7 kg front-load washing machine suited to a small family.',
          specs: { brand: 'Demo', capacity: '7 kg', type: 'Front load' },
          stockCount: 2,
          securityDepositPaise: 400000,
          tenureTiers: [
            { tenureMonths: 1, monthlyRentPaise: 240000 },
            { tenureMonths: 3, monthlyRentPaise: 230000 },
            { tenureMonths: 6, monthlyRentPaise: 220000 },
            { tenureMonths: 12, monthlyRentPaise: 210000 },
          ],
        },
        {
          title: '43-Inch Smart LED TV',
          subcategory: APPLIANCE_SUBCATEGORIES[3],
          category: PRODUCT_CATEGORIES.APPLIANCES,
          description: 'A 43-inch smart television with streaming apps and Full HD picture.',
          specs: { brand: 'Demo', screenSize: '43 inch', resolution: 'Full HD' },
          stockCount: 3,
          securityDepositPaise: 300000,
          tenureTiers: [
            { tenureMonths: 1, monthlyRentPaise: 180000 },
            { tenureMonths: 3, monthlyRentPaise: 170000 },
            { tenureMonths: 6, monthlyRentPaise: 160000 },
            { tenureMonths: 12, monthlyRentPaise: 150000 },
          ],
        },
        {
          title: 'Two-Door Wardrobe',
          subcategory: FURNITURE_SUBCATEGORIES[3],
          category: PRODUCT_CATEGORIES.FURNITURE,
          description: 'A practical two-door wardrobe with hanging and shelf storage.',
          specs: { brand: 'Demo', doors: '2', material: 'Engineered wood' },
          stockCount: 3,
          securityDepositPaise: 0,
          tenureTiers: [
            { tenureMonths: 1, monthlyRentPaise: 120000 },
            { tenureMonths: 3, monthlyRentPaise: 110000 },
            { tenureMonths: 6, monthlyRentPaise: 100000 },
            { tenureMonths: 12, monthlyRentPaise: 90000 },
          ],
        },
      ];

      for (const product of demoProducts) {
        await Product.findOneAndUpdate(
          { vendorId: vendor._id, title: product.title },
          {
            $setOnInsert: {
              ...product,
              vendorId: vendor._id,
              cityId: city._id,
              images: [
                {
                  publicId: `demo/${product.subcategory}`,
                  url: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
                  thumbnailUrl:
                    'https://res.cloudinary.com/demo/image/upload/c_thumb,w_200,h_200/sample.jpg',
                },
              ],
              condition: PRODUCT_CONDITIONS.LIKE_NEW,
              startingRentPaise: Math.min(
                ...product.tenureTiers.map((tier) => tier.monthlyRentPaise)
              ),
              deliveryLeadTimeHours: 48,
              status: PRODUCT_STATUSES.ACTIVE,
            },
          },
          { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
        );
      }
      logger.info(
        {
          city: city.name,
          vendor: vendor.businessName,
          users: demoUsers.length,
          products: demoProducts.length,
        },
        'Ensured realistic Jaipur demo data'
      );
    } else {
      logger.info(
        'Demo seed skipped; set DEMO_SEED=true and DEMO_PASSWORD to seed local demo data'
      );
    }

    logger.info('Seed script completed successfully.');
  } catch (error) {
    logger.error({ err: error }, 'Error occurred during database seeding');
    process.exitCode = 1;
  } finally {
    await disconnectDatabase();
    logger.info('Database disconnected.');
  }
}

seedDatabase().catch((err) => {
  logger.error({ err }, 'Fatal seed failure');
  process.exitCode = 1;
});
