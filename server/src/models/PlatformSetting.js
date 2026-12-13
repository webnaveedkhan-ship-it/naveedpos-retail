const mongoose = require('mongoose');

const additionalAccountSchema = new mongoose.Schema(
  {
    id: { type: String, trim: true, default: '' },
    label: { type: String, trim: true, default: '' },
    channelType: {
      type: String,
      enum: ['BANK_TRANSFER', 'JAZZCASH', 'EASYPAISA', 'NAYAPAY', 'SADAPAY', 'OTHER'],
      default: 'OTHER',
    },
    title: { type: String, trim: true, default: '' },
    accountNumber: { type: String, trim: true, default: '' },
    iban: { type: String, trim: true, default: '' },
    note: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const platformSettingSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'default',
      unique: true,
      index: true,
    },
    // Mobile Wallets
    jazzCashName: { type: String, trim: true, default: 'JazzCash Wallet' },
    jazzCashNumber: { type: String, trim: true, default: '0300-1234567' },
    jazzCashTitle: { type: String, trim: true, default: 'Naveed Khan' },
    jazzCashIban: { type: String, trim: true, default: '' },

    easyPaisaName: { type: String, trim: true, default: 'EasyPaisa Wallet' },
    easyPaisaNumber: { type: String, trim: true, default: '0345-7654321' },
    easyPaisaTitle: { type: String, trim: true, default: 'Naveed Khan' },
    easyPaisaIban: { type: String, trim: true, default: '' },

    // Primary Bank Transfer (IBFT)
    bankName: { type: String, trim: true, default: 'Meezan Bank Limited' },
    bankAccountTitle: { type: String, trim: true, default: 'Naveed Khan' },
    bankAccountNumber: { type: String, trim: true, default: '02010108976543' },
    bankIban: { type: String, trim: true, default: 'PK64MEZN0002010108976543' },

    // Any extra configured accounts (Nayapay, SadaPay, Raast, etc.)
    additionalAccounts: {
      type: [additionalAccountSchema],
      default: [],
    },

    // Platform Governance & Support
    defaultTrialDays: { type: String, trim: true, default: '14' },
    supportPhone: { type: String, trim: true, default: '+92 300 0000000' },
    supportEmail: { type: String, trim: true, default: 'support@naveedpos.com' },
    allowPublicSignup: { type: Boolean, default: true },

    // Sign-In Access Control & Allowlist Governance
    restrictLoginToApproved: { type: Boolean, default: false },
    enforceEmailAllowlist: { type: Boolean, default: false },
    allowedLoginEmails: { type: String, trim: true, default: '' },
    allowedLoginDomains: { type: String, trim: true, default: '' },
    allowDemoAccounts: { type: Boolean, default: true },

    // Master Starter Supermart Product Catalog Template
    starterCatalog: {
      type: mongoose.Schema.Types.Mixed,
      default: undefined,
    },

    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('PlatformSetting', platformSettingSchema);
