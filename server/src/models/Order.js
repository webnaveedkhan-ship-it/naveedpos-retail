const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema({
  product: {
    type: mongoose.Schema.Types.Mixed,
    required: true,
  },
  title: {
    type: String,
    required: true,
  },
  sku: {
    type: String,
    required: true,
  },
  price: {
    type: Number,
    required: true,
    alias: 'sellingPrice',
  },
  costPrice: {
    type: Number,
    default: 0,
  },
  size: {
    type: String,
    default: '',
  },
  color: {
    type: String,
    default: '',
  },
  imageUrl: {
    type: String,
    default: '',
  },
  quantity: {
    type: Number,
    required: true,
    min: [1, 'Quantity must be at least 1'],
  },
  subtotal: {
    type: Number,
    required: true,
  },
  returnedQuantity: {
    type: Number,
    default: 0,
    min: 0,
  },
  servingOption: {
    type: String,
    default: '',
  },
  addons: [
    {
      name: { type: String, default: '' },
      price: { type: Number, default: 0 },
    },
  ],
  kitchenNote: {
    type: String,
    default: '',
  },
  genericName: {
    type: String,
    default: '',
  },
  strength: {
    type: String,
    default: '',
  },
  batchNumber: {
    type: String,
    default: '',
  },
  expiryDate: {
    type: Date,
    default: null,
  },
  soldUnitType: {
    type: String,
    default: 'Box',
  },
  unitMultiplier: {
    type: Number,
    default: 1,
  },
  stripsPerBox: {
    type: Number,
    default: 1,
  },
  tabletsPerStrip: {
    type: Number,
    default: 1,
  },
  maxDiscountPercent: {
    type: Number,
    default: 0,
  },
  piecesPerCarton: {
    type: Number,
    default: 1,
  },
  pricingTier: {
    type: String,
    enum: ['WHOLESALE', 'RETAIL', 'STANDARD', 'PREMIUM', 'BULK', 'CUSTOM'],
    default: 'WHOLESALE',
  },
});

const orderSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      required: true,
      index: true,
    },
    orderNumber: {
      type: String,
      required: true,
      index: true,
    },
    clientTxnId: {
      type: String,
      default: '',
      index: true,
      trim: true,
    },
    isOfflineSync: {
      type: Boolean,
      default: false,
    },
    offlineCreatedAt: {
      type: Date,
      default: null,
    },
    cashier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    cashierName: {
      type: String,
      required: true,
    },
    customer: {
      khataId: {
        type: mongoose.Schema.Types.Mixed,
        default: null,
      },
      name: {
        type: String,
        default: 'Walk-in Customer',
      },
      phone: {
        type: String,
        default: '',
      },
    },
    items: [orderItemSchema],
    subtotal: {
      type: Number,
      required: true,
      min: 0,
    },
    taxRate: {
      type: Number,
      default: 0,
      min: 0,
    },
    taxAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    discountType: {
      type: String,
      enum: ['percentage', 'fixed'],
      default: 'fixed',
    },
    discountValue: {
      type: Number,
      default: 0,
      min: 0,
    },
    discountAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    grandTotal: {
      type: Number,
      required: true,
      min: 0,
      alias: 'total',
    },
    totalCost: {
      type: Number,
      default: 0,
    },
    netProfit: {
      type: Number,
      default: 0,
    },
    paymentMethod: {
      type: String,
      enum: [
        'CASH',
        'CARD',
        'KHATA',
        'SPLIT',
        'JAZZCASH',
        'EASYPAISA',
        'JAZZCASH_EASYPAISA',
        'BANK',
        'BANK_TRANSFER',
        'cash',
        'card',
        'khata',
        'split',
        'jazzcash',
        'easypaisa',
        'jazzcash_easypaisa',
        'bank',
        'bank_transfer',
      ],
      required: true,
      uppercase: true,
    },
    paymentDetails: {
      cashTendered: {
        type: Number,
        default: 0,
      },
      changeGiven: {
        type: Number,
        default: 0,
      },
      cardAmount: {
        type: Number,
        default: 0,
      },
      cardLast4: {
        type: String,
        default: '',
      },
      cashAmount: {
        type: Number,
        default: 0,
      },
      khataAmount: {
        type: Number,
        default: 0,
      },
      previousDebt: {
        type: Number,
        default: 0,
      },
      balanceAfter: {
        type: Number,
        default: 0,
      },
      walletType: {
        type: String,
        default: '',
      },
      transactionRef: {
        type: String,
        default: '',
      },
      bankName: {
        type: String,
        default: '',
      },
    },
    status: {
      type: String,
      enum: ['completed', 'partially_refunded', 'refunded', 'cancelled'],
      default: 'completed',
    },
    totalRefunded: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalCostRefunded: {
      type: Number,
      default: 0,
      min: 0,
    },
    returns: [
      {
        returnId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'SalesReturn',
        },
        returnNumber: String,
        amount: Number,
        itemsCount: Number,
        returnedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
    orderType: {
      type: String,
      enum: ['DINE_IN', 'TAKEAWAY', 'DELIVERY', 'STANDARD', 'dine_in', 'takeaway', 'delivery', 'standard'],
      default: 'DINE_IN',
    },
    tableNumber: {
      type: String,
      default: '',
      trim: true,
    },
    tokenNumber: {
      type: String,
      default: '',
      trim: true,
    },
    patientName: {
      type: String,
      default: '',
      trim: true,
    },
    doctorName: {
      type: String,
      default: '',
      trim: true,
    },
    biltyNumber: {
      type: String,
      default: '',
      trim: true,
    },
    transportName: {
      type: String,
      default: '',
      trim: true,
    },
    routeArea: {
      type: String,
      default: '',
      trim: true,
    },
    shopName: {
      type: String,
      default: '',
      trim: true,
    },
    partyName: {
      type: String,
      default: '',
      trim: true,
    },
    businessType: {
      type: String,
      default: '',
      index: true,
    },
    pricingTier: {
      type: String,
      enum: ['WHOLESALE', 'RETAIL', 'STANDARD', 'PREMIUM', 'BULK', 'CUSTOM'],
      default: 'WHOLESALE',
    },
    moduleMetadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    schemaVersion: {
      type: Number,
      default: 1,
    },
    orderNote: {
      type: String,
      default: '',
    },
    notes: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
orderSchema.index({ tenantId: 1, createdAt: -1 });
orderSchema.index({ tenantId: 1, orderNumber: 1 });
orderSchema.index({ tenantId: 1, clientTxnId: 1 });
orderSchema.index({ tenantId: 1, 'customer.khataId': 1 });

module.exports = mongoose.model('Order', orderSchema);
