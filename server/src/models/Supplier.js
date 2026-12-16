const mongoose = require('mongoose');

const supplierTransactionSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['BILL_ADDED', 'PAYMENT_MADE', 'OPENING_BALANCE'],
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    paidAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    balanceAfter: {
      type: Number,
      required: true,
      default: 0,
    },
    invoiceNumber: {
      type: String,
      trim: true,
      default: '',
    },
    paymentMethod: {
      type: String,
      trim: true,
      default: 'Cash',
    },
    reference: {
      type: String,
      trim: true,
      default: '',
    },
    items: {
      type: Array,
      default: [],
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    date: {
      type: Date,
      default: Date.now,
    },
    recordedBy: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    recordedByName: {
      type: String,
      default: '',
    },
  },
  { _id: true }
);

const supplierSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Supplier contact person or business name is required'],
      trim: true,
    },
    companyName: {
      type: String,
      trim: true,
      default: '',
    },
    phone: {
      type: String,
      required: [true, 'Supplier phone number is required'],
      trim: true,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    address: {
      type: String,
      trim: true,
      default: '',
    },
    balancePayable: {
      type: Number,
      default: 0,
      min: [0, 'Balance payable cannot be negative'],
    },
    totalPurchases: {
      type: Number,
      default: 0,
    },
    totalPaid: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'active',
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    transactions: {
      type: [supplierTransactionSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

supplierSchema.index({ tenantId: 1, phone: 1 });
supplierSchema.index({ tenantId: 1, name: 'text', companyName: 'text' });

module.exports = mongoose.model('Supplier', supplierSchema);
