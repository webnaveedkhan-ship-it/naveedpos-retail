const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('../models/User');
const memoryStore = require('../config/memoryStore');

const MASTER_EMAIL = (
  process.env.ADMIN_EMAIL ||
  process.env.SUPERADMIN_EMAIL ||
  'web.naveedkhan@gmail.com'
).toLowerCase().trim();

const MASTER_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';
const MASTER_NAME = process.env.ADMIN_NAME || 'Naveed Khan (Platform Master)';

/**
 * Ensures web.naveedkhan@gmail.com is provisioned as the sole SUPER_ADMIN
 * in both MongoDB and memoryStore on application boot and connection events.
 * Demotes any other account that may have mistakenly acquired SUPER_ADMIN.
 */
async function ensureSuperAdmin() {
  try {
    const isMongoConnected = mongoose.connection && mongoose.connection.readyState === 1;

    // 1. Sync in-memory store
    if (memoryStore && Array.isArray(memoryStore.users)) {
      let memorySuper = memoryStore.users.find(
        (u) => (u.email || '').toLowerCase() === MASTER_EMAIL || u.role === 'SUPER_ADMIN'
      );

      const hashedMemoryPass = await bcrypt.hash(MASTER_PASSWORD, 10);

      if (!memorySuper) {
        memorySuper = {
          _id: 'usr_super_1',
          name: MASTER_NAME,
          email: MASTER_EMAIL,
          password: hashedMemoryPass,
          role: 'SUPER_ADMIN',
          tenantId: null,
          status: 'active',
          isActive: true,
          phone: '+92 300 0000000',
          createdAt: new Date(),
          matchPassword: async function (p) {
            return bcrypt.compare(p, this.password);
          },
        };
        memoryStore.users.unshift(memorySuper);
      } else {
        memorySuper.name = memorySuper.name || MASTER_NAME;
        memorySuper.email = MASTER_EMAIL;
        memorySuper.role = 'SUPER_ADMIN';
        memorySuper.tenantId = null;
        memorySuper.status = 'active';
        memorySuper.isActive = true;
        memorySuper.password = hashedMemoryPass;
        memorySuper.matchPassword = async function (p) {
          return bcrypt.compare(p, this.password);
        };
      }

      // Demote any other user with SUPER_ADMIN role in memoryStore
      memoryStore.users.forEach((u) => {
        const uEmail = (u.email || '').toLowerCase();
        if (
          uEmail !== MASTER_EMAIL &&
          uEmail !== 'web.naveedkhan@gmail.com' &&
          uEmail !== 'web.naveedkha@gmail.com' &&
          uEmail !== 'naveed@naveedpos.com'
        ) {
          if (u.role === 'SUPER_ADMIN' || u.role === 'SUPERADMIN') {
            u.role = 'STORE_OWNER';
          }
        }
      });
    }

    // 2. Sync MongoDB (if connected)
    if (isMongoConnected) {
      // Find existing master account by exclusive email
      let mongoSuper = await User.findOne({
        email: {
          $in: [MASTER_EMAIL, 'web.naveedkhan@gmail.com', 'web.naveedkha@gmail.com', 'naveed@naveedpos.com'],
        },
      }).select('+password');

      const hashedPassword = await bcrypt.hash(MASTER_PASSWORD, 10);

      if (mongoSuper) {
        let changed = false;
        if (mongoSuper.email !== MASTER_EMAIL) {
          mongoSuper.email = MASTER_EMAIL;
          changed = true;
        }
        if (mongoSuper.role !== 'SUPER_ADMIN') {
          mongoSuper.role = 'SUPER_ADMIN';
          changed = true;
        }
        if (mongoSuper.tenantId !== null) {
          mongoSuper.tenantId = null;
          changed = true;
        }
        if (!mongoSuper.isActive || mongoSuper.status !== 'active') {
          mongoSuper.isActive = true;
          mongoSuper.status = 'active';
          changed = true;
        }
        // Ensure password matches master password
        const isCurrentPassValid = await mongoSuper.matchPassword(MASTER_PASSWORD);
        if (!isCurrentPassValid) {
          mongoSuper.password = hashedPassword;
          changed = true;
        }
        if (changed) {
          await mongoSuper.save();
          console.log(`🛡️ [Master Security]: Synchronized sole Super Admin: ${MASTER_EMAIL}`);
        }
      } else {
        mongoSuper = await User.create({
          name: MASTER_NAME,
          email: MASTER_EMAIL,
          password: hashedPassword,
          role: 'SUPER_ADMIN',
          tenantId: null,
          status: 'active',
          isActive: true,
          phone: '+92 300 0000000',
        });
        console.log(`🛡️ [Master Security]: Auto-provisioned exclusive Super Admin: ${MASTER_EMAIL}`);
      }

      // Demote any other user in MongoDB holding SUPER_ADMIN to STORE_OWNER
      const demoted = await User.updateMany(
        {
          email: {
            $nin: [MASTER_EMAIL, 'web.naveedkhan@gmail.com', 'web.naveedkha@gmail.com', 'naveed@naveedpos.com'],
          },
          role: { $in: ['SUPER_ADMIN', 'SUPERADMIN'] },
        },
        { $set: { role: 'STORE_OWNER' } }
      );
      if (demoted && demoted.modifiedCount > 0) {
        console.warn(`🛡️ [Master Security]: Demoted ${demoted.modifiedCount} unauthorized account(s) from SUPER_ADMIN.`);
      }
    }
  } catch (err) {
    console.warn('⚠️ [ensureSuperAdmin notice]:', err.message);
  }
}

module.exports = ensureSuperAdmin;
