const express = require('express');
const router = express.Router();
const {
  getSuppliers,
  createSupplier,
  addSupplierBill,
  recordSupplierPayment,
  deleteSupplier,
} = require('../controllers/supplierController');
const { protect } = require('../middleware/authMiddleware');
const { tenantMiddleware } = require('../middleware/tenantMiddleware');

router.use(protect);
router.use(tenantMiddleware);

router.route('/')
  .get(getSuppliers)
  .post(createSupplier);

router.route('/:id')
  .delete(deleteSupplier);

router.route('/:id/bill')
  .post(addSupplierBill);

router.route('/:id/pay')
  .post(recordSupplierPayment);

module.exports = router;
