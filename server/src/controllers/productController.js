const mongoose = require('mongoose');
const Product = require('../models/Product');
const Category = require('../models/Category');
const Tenant = require('../models/Tenant');
const memoryStore = require('../config/memoryStore');
const { getPlanLimits } = require('../config/plans');
const { INDUSTRY_CATEGORIES, normalizeBusinessType } = require('../config/businessModules');
const { uploadToCloud } = require('../services/cloudStorageService');
const { getDummyProducts } = require('../config/dummyProducts');

const isMemoryMode = () => Boolean(global.useMemoryStore || !mongoose.connection || mongoose.connection.readyState !== 1);

const parseJsonArrayField = (raw) => {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
};

const getProducts = async (req, res, next) => {
  try {
    const {
      search,
      category,
      businessType,
      lowStock,
      page = 1,
      limit = 20,
      all = 'false',
      sort = 'title',
    } = req.query;

    const tenantId = req.user.tenantId;

    if (isMemoryMode()) {
      const matchTenant = (p) => {
        if (!p) return false;
        if (!tenantId) return true;
        return (p.tenantId || '').toString() === tenantId.toString();
      };

      let filtered = memoryStore.products.filter(
        (p) => p && p.status === 'active' && matchTenant(p)
      );

      if (search && search.trim() !== '') {
        const q = search.trim().toLowerCase();
        filtered = filtered.filter(
          (p) =>
            (p.name || p.title || '').toLowerCase().includes(q) ||
            (p.barcode || p.sku || '').toLowerCase().includes(q) ||
            (p.genericName || p.formulaName || '').toLowerCase().includes(q)
        );
      }

      if (category && category !== 'All') {
        filtered = filtered.filter((p) => p.category === category);
      }

      if (businessType && businessType !== 'All') {
        const normBType = normalizeBusinessType(businessType);
        filtered = filtered.filter(
          (p) => (p.businessType || 'GENERAL_STORE').toUpperCase() === normBType.toUpperCase()
        );

        // Auto-seed dummy products if empty for this businessType and no active search query
        if (filtered.length === 0 && (!search || search.trim() === '') && (!category || category === 'All') && tenantId) {
          const dummy = getDummyProducts(tenantId, normBType);
          dummy.forEach((p) => memoryStore.products.push(p));
          filtered = memoryStore.products.filter(
            (p) => p && p.status === 'active' && matchTenant(p) && (p.businessType || 'GENERAL_STORE').toUpperCase() === normBType.toUpperCase()
          );
        }
      } else {
        // Auto-seed default store dummy products if completely empty and no search query
        if (filtered.length === 0 && (!search || search.trim() === '') && (!category || category === 'All') && tenantId) {
          let tenantBType = req.user?.businessType || 'GENERAL_STORE';
          if (tenantId) {
            const t = (memoryStore.tenants || []).find((x) => x && (x._id || '').toString() === tenantId.toString());
            if (t?.businessType) tenantBType = t.businessType;
          }
          const dummy = getDummyProducts(tenantId, tenantBType);
          dummy.forEach((p) => memoryStore.products.push(p));
          filtered = memoryStore.products.filter(
            (p) => p && p.status === 'active' && matchTenant(p)
          );
        }
      }

      if (lowStock === 'true') {
        filtered = filtered.filter(
          (p) =>
            Number(p.stock !== undefined ? p.stock : p.stockQuantity || 0) <=
            Number(p.minStockAlert !== undefined ? p.minStockAlert : (p.lowStockAlert || 5))
        );
      }

      if (all === 'true') {
        return res.status(200).json({
          success: true,
          count: filtered.length,
          products: filtered,
        });
      }

      const pageNum = parseInt(page, 10) || 1;
      const limitNum = parseInt(limit, 10) || 20;
      const skip = (pageNum - 1) * limitNum;
      const paginated = filtered.slice(skip, skip + limitNum);

      return res.status(200).json({
        success: true,
        count: paginated.length,
        total: filtered.length,
        totalPages: Math.ceil(filtered.length / limitNum) || 1,
        currentPage: pageNum,
        products: paginated,
      });
    }

    const query = { status: 'active', tenantId };
    if (search && search.trim() !== '') {
      const searchRegex = new RegExp(search.trim(), 'i');
      query.$or = [
        { name: searchRegex },
        { title: searchRegex },
        { barcode: searchRegex },
        { sku: searchRegex },
        { genericName: searchRegex },
        { formulaName: searchRegex },
      ];
    }
    if (category && category !== 'All') {
      query.category = category;
    }
    if (businessType && businessType !== 'All') {
      query.businessType = businessType.toUpperCase();
    }
    if (lowStock === 'true') {
      query.$expr = {
        $lte: [
          { $ifNull: ['$stock', '$stockQuantity'] },
          { $ifNull: ['$minStockAlert', '$lowStockAlert'] },
        ],
      };
    }

    if (all === 'true') {
      const products = await Product.find(query).sort({ name: 1, title: 1 });
      return res.status(200).json({
        success: true,
        count: (products || []).length,
        products: products || [],
      });
    }

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 20;
    const skip = (pageNum - 1) * limitNum;

    const total = await Product.countDocuments(query);
    const products = await Product.find(query)
      .sort({ name: 1, title: 1 })
      .skip(skip)
      .limit(limitNum);

    res.status(200).json({
      success: true,
      count: (products || []).length,
      total: total || 0,
      totalPages: Math.ceil((total || 0) / limitNum) || 1,
      currentPage: pageNum,
      products: products || [],
    });
  } catch (error) {
    next(error);
  }
};

const getProductById = async (req, res, next) => {
  try {
    const tenantId = req.user.tenantId;

    if (isMemoryMode()) {
      const product = memoryStore.products.find(
        (p) => p._id === req.params.id && (!tenantId || p.tenantId === tenantId)
      );
      if (!product) {
        return res.status(404).json({ success: false, message: 'Product not found' });
      }
      return res.status(200).json({ success: true, product });
    }

    const product = await Product.findOne({ _id: req.params.id, tenantId });
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }
    res.status(200).json({ success: true, product });
  } catch (error) {
    next(error);
  }
};

const getProductBySku = async (req, res, next) => {
  try {
    const tenantId = req.user.tenantId;

    if (isMemoryMode()) {
      const product = memoryStore.products.find(
        (p) => p.sku === req.params.sku.toUpperCase() && p.status === 'active' && (!tenantId || p.tenantId === tenantId)
      );
      if (!product) {
        return res.status(404).json({
          success: false,
          message: `Product with barcode/SKU '${req.params.sku}' not found`,
        });
      }
      return res.status(200).json({ success: true, product });
    }

    const product = await Product.findOne({
      sku: req.params.sku.toUpperCase(),
      status: 'active',
      tenantId,
    });
    if (!product) {
      return res.status(404).json({
        success: false,
        message: `Product with barcode/SKU '${req.params.sku}' not found`,
      });
    }
    res.status(200).json({ success: true, product });
  } catch (error) {
    next(error);
  }
};

const createProduct = async (req, res, next) => {
  try {
    const {
      name,
      title,
      barcode,
      sku,
      category,
      salePrice,
      price,
      costPrice,
      stock,
      stockQuantity,
      minStockAlert,
      lowStockAlert,
      businessType = 'GENERAL_STORE',
      description,
      unitType = 'piece',
      allowFractional = false,
      cartonSize = 1,
      cartonPrice = 0,
    } = req.body;

    const tenantId = req.user.tenantId;

    // Check Plan Limits & Entitlements
    let tenant;
    if (isMemoryMode()) {
      tenant = (memoryStore.tenants || []).find((t) => t._id === tenantId);
    } else {
      tenant = await Tenant.findById(tenantId);
    }

    const limits = tenant?.planLimits || getPlanLimits(tenant?.plan);
    const isFractionalRequested =
      allowFractional === true ||
      allowFractional === 'true' ||
      ['kg', 'gram', 'liter'].includes(unitType);

    // 1. Fractional Unit Pricing Entitlement (Premium Plan / Trial only)
    if (isFractionalRequested && limits && limits.allowFractionalUnits === false) {
      return res.status(403).json({
        success: false,
        code: 'PLAN_LIMIT_REACHED',
        message:
          'Custom Fractional Unit Pricing (Kg, Grams, Dozens) is an exclusive feature of the Premium Supermart plan. Please upgrade your store plan.',
      });
    }

    // 2. Catalog Product Count Limit
    const currentProductsCount = isMemoryMode()
      ? (memoryStore.products || []).filter((p) => p.tenantId === tenantId).length
      : await Product.countDocuments({ tenantId });

    if (limits && currentProductsCount >= limits.maxProducts) {
      return res.status(403).json({
        success: false,
        code: 'PLAN_LIMIT_REACHED',
        message: `Product catalog limit of ${limits.maxProducts} reached for your ${tenant?.plan?.toUpperCase() || 'CURRENT'} plan. Please upgrade to Standard or Premium to add more products.`,
      });
    }

    const finalName = (name || title || '').trim();
    if (!finalName) {
      return res.status(400).json({ success: false, message: 'Product name is required.' });
    }

    const finalBarcode = (barcode || sku || ('SKU-' + Date.now())).trim().toUpperCase();
    const effectivePrice = Number(
      salePrice !== undefined && salePrice !== ''
        ? salePrice
        : price !== undefined && price !== ''
        ? price
        : req.body.sellingPrice || 0
    );
    const effectiveCost = Number(costPrice) || 0;
    const effectiveStock = Number(
      stock !== undefined && stock !== ''
        ? stock
        : stockQuantity !== undefined && stockQuantity !== ''
        ? stockQuantity
        : 0
    );
    const effectiveMinAlert = Number(
      minStockAlert !== undefined && minStockAlert !== ''
        ? minStockAlert
        : lowStockAlert !== undefined && lowStockAlert !== ''
        ? lowStockAlert
        : 5
    );

    const allowedTypes = ['FOOTWEAR', 'GARMENTS', 'GENERAL_STORE', 'SUPERMARKET', 'PERFUME', 'COSMETICS', 'RESTAURANT_CAFE', 'PHARMACY', 'WHOLESALE'];
    const finalBusinessType = allowedTypes.includes((businessType || '').toUpperCase())
      ? businessType.toUpperCase()
      : 'GENERAL_STORE';

    const rawVariants = parseJsonArrayField(req.body.variants);
    const parsedServingOptions = parseJsonArrayField(req.body.servingOptions).map((opt) => ({
      name: (opt?.name || '').toString().trim(),
      price: Number(opt?.price) || 0,
      costPrice: Number(opt?.costPrice) || 0,
    })).filter((opt) => opt.name);
    const parsedAddons = parseJsonArrayField(req.body.addons).map((add) => ({
      name: (add?.name || '').toString().trim(),
      price: Number(add?.price) || 0,
    })).filter((add) => add.name);

    const normalizedVariants = rawVariants.map((v, idx) => ({
      size: (v.size || '').toString().trim(),
      color: (v.color || '').toString().trim(),
      shade: (v.shade || '').toString().trim(),
      sku: (v.sku || `${finalBarcode}-V${idx + 1}`).toString().trim().toUpperCase(),
      stock: Number(v.stock !== undefined ? v.stock : (v.stockQuantity !== undefined ? v.stockQuantity : 0)),
      stockQuantity: Number(v.stock !== undefined ? v.stock : (v.stockQuantity !== undefined ? v.stockQuantity : 0)),
      price: Number(v.price !== undefined && v.price !== '' ? v.price : (v.salePrice !== undefined && v.salePrice !== '' ? v.salePrice : effectivePrice)),
      costPrice: Number(v.costPrice !== undefined && v.costPrice !== '' ? v.costPrice : effectiveCost),
    }));

    // If variants have stock and total stock wasn't specified, calculate sum
    const totalVariantStock = normalizedVariants.reduce((sum, v) => sum + (v.stock || 0), 0);
    const finalStockCount = normalizedVariants.length > 0 && effectiveStock === 0 ? totalVariantStock : effectiveStock;

    const fallbackImg = 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&auto=format&fit=crop';

    if (isMemoryMode()) {
      const exists = memoryStore.products.find(
        (p) =>
          p &&
          ((p.barcode || p.sku || '').toUpperCase() === finalBarcode) &&
          (p.tenantId || '').toString() === (tenantId || '').toString()
      );
      if (exists) {
        return res.status(400).json({
          success: false,
          message: `A product with SKU/Barcode "${finalBarcode}" already exists in your store.`,
        });
      }
      const isFractional = isFractionalRequested;
      let imagePath = req.body.image || '';
      if (req.file) {
        const uploaded = await uploadToCloud(req.file.buffer, req.file.originalname, req.file.mimetype, 'products');
        imagePath = uploaded.url;
      }
      const newProduct = {
        _id: `prod_${Date.now()}`,
        tenantId,
        name: finalName,
        title: finalName,
        barcode: finalBarcode,
        sku: finalBarcode,
        category: category || 'General Retail',
        costPrice: effectiveCost,
        salePrice: effectivePrice,
        price: effectivePrice,
        stock: finalStockCount,
        stockQuantity: finalStockCount,
        minStockAlert: effectiveMinAlert,
        lowStockAlert: effectiveMinAlert,
        businessType: finalBusinessType,
        unitType: unitType || 'piece',
        allowFractional: isFractional,
        cartonSize: Number(cartonSize || req.body.piecesPerCarton) || 1,
        piecesPerCarton: Number(req.body.piecesPerCarton || cartonSize) || 1,
        cartonPrice: Number(cartonPrice || req.body.wholesalePrice) || 0,
        wholesalePrice: req.body.wholesalePrice !== undefined ? Number(req.body.wholesalePrice) : (Number(cartonPrice) || effectivePrice),
        retailPrice: req.body.retailPrice !== undefined ? Number(req.body.retailPrice) : Math.round(effectivePrice * 1.15),
        wholesalePiecePrice: req.body.wholesalePiecePrice !== undefined ? Number(req.body.wholesalePiecePrice) : effectivePrice,
        image: imagePath || fallbackImg,
        description: description || '',
        variants: normalizedVariants,
        servingOptions: parsedServingOptions,
        addons: parsedAddons,
        prepTimeMinutes: Number(req.body.prepTimeMinutes) || 15,
        kitchenStation: req.body.kitchenStation || '',
        kitchenNote: req.body.kitchenNote || '',
        articleCode: req.body.articleCode || '',
        color: req.body.color || '',
        soleMaterial: req.body.soleMaterial || '',
        genderFit: req.body.genderFit || '',
        fabric: req.body.fabric || '',
        piecesSet: req.body.piecesSet || '',
        fragranceType: req.body.fragranceType || '',
        brand: req.body.brand || '',
        manufacturer: req.body.manufacturer || req.body.brand || '',
        scentNotes: req.body.scentNotes || '',
        shade: req.body.shade || '',
        volumeWeight: req.body.volumeWeight || '',
        retailCartonPrice: req.body.retailCartonPrice !== undefined ? Number(req.body.retailCartonPrice) : 0,
        minOrderQty: Number(req.body.minOrderQty) || 1,
        isAvailable: req.body.isAvailable !== undefined ? !(req.body.isAvailable === false || req.body.isAvailable === 'false') : true,
        genericName: req.body.genericName || req.body.formulaName || '',
        formulaName: req.body.formulaName || req.body.genericName || '',
        strength: req.body.strength || '',
        batchNumber: req.body.batchNumber || '',
        expiryDate: req.body.expiryDate ? new Date(req.body.expiryDate) : null,
        packType: req.body.packType || 'Box',
        stripsPerBox: Number(req.body.stripsPerBox) || 1,
        tabletsPerStrip: Number(req.body.tabletsPerStrip) || 1,
        boxPrice: req.body.boxPrice !== undefined ? Number(req.body.boxPrice) : effectivePrice,
        stripPrice: req.body.stripPrice !== undefined ? Number(req.body.stripPrice) : 0,
        loosePrice: req.body.loosePrice !== undefined ? Number(req.body.loosePrice) : 0,
        maxDiscountPercent: Number(req.body.maxDiscountPercent) || 0,
        moduleMetadata:
          req.body.moduleMetadata && typeof req.body.moduleMetadata === 'object'
            ? req.body.moduleMetadata
            : {},
        schemaVersion: 1,
        status: 'active',
        createdAt: new Date(),
      };
      memoryStore.products.unshift(newProduct);
      return res.status(201).json({ success: true, message: 'Product created successfully', product: newProduct });
    }

    const existingProduct = await Product.findOne({
      $or: [{ barcode: finalBarcode }, { sku: finalBarcode }],
      tenantId,
    });
    if (existingProduct) {
      return res.status(400).json({
        success: false,
        message: `A product with SKU/Barcode "${finalBarcode}" already exists in your store.`,
      });
    }

    let imagePath = '';
    if (req.file) {
      const uploaded = await uploadToCloud(req.file.buffer, req.file.originalname, req.file.mimetype, 'products');
      imagePath = uploaded.url;
    } else if (req.body.image) {
      imagePath = req.body.image;
    }

    const isFractional = allowFractional === true || allowFractional === 'true' || ['kg', 'gram', 'liter'].includes(unitType) || finalBusinessType === 'PHARMACY';
    const product = await Product.create({
      tenantId,
      name: finalName,
      title: finalName,
      barcode: finalBarcode,
      sku: finalBarcode,
      category: category || 'General Retail',
      costPrice: effectiveCost,
      salePrice: effectivePrice,
      price: effectivePrice,
      stock: finalStockCount,
      stockQuantity: finalStockCount,
      minStockAlert: effectiveMinAlert,
      lowStockAlert: effectiveMinAlert,
      businessType: finalBusinessType,
      unitType: unitType || 'piece',
      allowFractional: isFractional,
      cartonSize: Number(cartonSize || req.body.piecesPerCarton) || 1,
      piecesPerCarton: Number(req.body.piecesPerCarton || cartonSize) || 1,
      cartonPrice: Number(cartonPrice || req.body.wholesalePrice) || 0,
      wholesalePrice: req.body.wholesalePrice !== undefined ? Number(req.body.wholesalePrice) : (Number(cartonPrice) || effectivePrice),
      retailPrice: req.body.retailPrice !== undefined ? Number(req.body.retailPrice) : Math.round(effectivePrice * 1.15),
      wholesalePiecePrice: req.body.wholesalePiecePrice !== undefined ? Number(req.body.wholesalePiecePrice) : effectivePrice,
      image: imagePath || fallbackImg,
      description: description || '',
      variants: normalizedVariants,
      servingOptions: parsedServingOptions,
      addons: parsedAddons,
      prepTimeMinutes: Number(req.body.prepTimeMinutes) || 15,
      kitchenStation: req.body.kitchenStation || '',
      kitchenNote: req.body.kitchenNote || '',
      articleCode: req.body.articleCode || '',
      color: req.body.color || '',
      soleMaterial: req.body.soleMaterial || '',
      genderFit: req.body.genderFit || '',
      fabric: req.body.fabric || '',
      piecesSet: req.body.piecesSet || '',
      fragranceType: req.body.fragranceType || '',
      brand: req.body.brand || '',
      manufacturer: req.body.manufacturer || req.body.brand || '',
      scentNotes: req.body.scentNotes || '',
      shade: req.body.shade || '',
      volumeWeight: req.body.volumeWeight || '',
      retailCartonPrice: req.body.retailCartonPrice !== undefined ? Number(req.body.retailCartonPrice) : 0,
      minOrderQty: Number(req.body.minOrderQty) || 1,
      isAvailable: req.body.isAvailable !== undefined ? !(req.body.isAvailable === false || req.body.isAvailable === 'false') : true,
      genericName: req.body.genericName || req.body.formulaName || '',
      formulaName: req.body.formulaName || req.body.genericName || '',
      strength: req.body.strength || '',
      batchNumber: req.body.batchNumber || '',
      expiryDate: req.body.expiryDate ? new Date(req.body.expiryDate) : null,
      packType: req.body.packType || 'Box',
      stripsPerBox: Number(req.body.stripsPerBox) || 1,
      tabletsPerStrip: Number(req.body.tabletsPerStrip) || 1,
      boxPrice: req.body.boxPrice !== undefined ? Number(req.body.boxPrice) : effectivePrice,
      stripPrice: req.body.stripPrice !== undefined ? Number(req.body.stripPrice) : 0,
      loosePrice: req.body.loosePrice !== undefined ? Number(req.body.loosePrice) : 0,
      maxDiscountPercent: Number(req.body.maxDiscountPercent) || 0,
      moduleMetadata:
        req.body.moduleMetadata && typeof req.body.moduleMetadata === 'object'
          ? req.body.moduleMetadata
          : {},
      schemaVersion: 1,
    });

    res.status(201).json({ success: true, message: 'Product created successfully', product });
  } catch (error) {
    next(error);
  }
};

const updateProduct = async (req, res, next) => {
  try {
    const tenantId = req.user.tenantId;

    let normalizedVariants = undefined;
    if (req.body.variants !== undefined) {
      normalizedVariants = parseJsonArrayField(req.body.variants).map((v, idx) => ({
        size: (v.size || '').toString().trim(),
        color: (v.color || '').toString().trim(),
        shade: (v.shade || '').toString().trim(),
        sku: (v.sku || `V${idx + 1}`).toString().trim().toUpperCase(),
        stock: Number(v.stock !== undefined ? v.stock : (v.stockQuantity !== undefined ? v.stockQuantity : 0)),
        stockQuantity: Number(v.stock !== undefined ? v.stock : (v.stockQuantity !== undefined ? v.stockQuantity : 0)),
        price: Number(v.price !== undefined && v.price !== '' ? v.price : (v.salePrice !== undefined && v.salePrice !== '' ? v.salePrice : 0)),
        costPrice: Number(v.costPrice !== undefined && v.costPrice !== '' ? v.costPrice : 0),
      }));
    }

    let parsedServingOptions = undefined;
    if (req.body.servingOptions !== undefined) {
      parsedServingOptions = parseJsonArrayField(req.body.servingOptions).map((opt) => ({
        name: (opt?.name || '').toString().trim(),
        price: Number(opt?.price) || 0,
        costPrice: Number(opt?.costPrice) || 0,
      })).filter((opt) => opt.name);
    }

    let parsedAddons = undefined;
    if (req.body.addons !== undefined) {
      parsedAddons = parseJsonArrayField(req.body.addons).map((add) => ({
        name: (add?.name || '').toString().trim(),
        price: Number(add?.price) || 0,
      })).filter((add) => add.name);
    }

    const nameVal = req.body.name || req.body.title;
    const barcodeVal = req.body.barcode || req.body.sku;
    const priceVal = req.body.salePrice !== undefined ? req.body.salePrice : req.body.price;
    const stockVal = req.body.stock !== undefined ? req.body.stock : req.body.stockQuantity;
    const alertVal = req.body.minStockAlert !== undefined ? req.body.minStockAlert : req.body.lowStockAlert;

    if (isMemoryMode()) {
      const index = memoryStore.products.findIndex((p) => p._id === req.params.id && p.tenantId === tenantId);
      if (index === -1) {
        return res.status(404).json({ success: false, message: 'Product not found' });
      }
      const existing = memoryStore.products[index];
      const updated = {
        ...existing,
        ...req.body,
        name: nameVal || existing.name || existing.title,
        title: nameVal || existing.title || existing.name,
        barcode: barcodeVal ? barcodeVal.toUpperCase() : existing.barcode || existing.sku,
        sku: barcodeVal ? barcodeVal.toUpperCase() : existing.sku || existing.barcode,
        salePrice: priceVal !== undefined ? Number(priceVal) : existing.salePrice || existing.price,
        price: priceVal !== undefined ? Number(priceVal) : existing.price || existing.salePrice,
        costPrice: req.body.costPrice !== undefined ? Number(req.body.costPrice) : existing.costPrice,
        stock: stockVal !== undefined ? Number(stockVal) : existing.stock !== undefined ? existing.stock : existing.stockQuantity,
        stockQuantity: stockVal !== undefined ? Number(stockVal) : existing.stockQuantity !== undefined ? existing.stockQuantity : existing.stock,
        minStockAlert: alertVal !== undefined ? Number(alertVal) : existing.minStockAlert || existing.lowStockAlert,
        lowStockAlert: alertVal !== undefined ? Number(alertVal) : existing.lowStockAlert || existing.minStockAlert,
        businessType: req.body.businessType ? req.body.businessType.toUpperCase() : existing.businessType || 'GENERAL_STORE',
        variants: normalizedVariants !== undefined ? normalizedVariants : existing.variants || [],
        servingOptions: parsedServingOptions !== undefined ? parsedServingOptions : existing.servingOptions || [],
        addons: parsedAddons !== undefined ? parsedAddons : existing.addons || [],
        expiryDate: req.body.expiryDate === '' ? null : (req.body.expiryDate !== undefined ? req.body.expiryDate : existing.expiryDate),
        isAvailable: req.body.isAvailable !== undefined ? !(req.body.isAvailable === false || req.body.isAvailable === 'false') : (existing.isAvailable !== undefined ? existing.isAvailable : true),
        image: existing.image,
      };
      if (req.file) {
        const uploaded = await uploadToCloud(req.file.buffer, req.file.originalname, req.file.mimetype, 'products');
        updated.image = uploaded.url;
      } else if (req.body.image !== undefined) {
        updated.image = req.body.image;
      }
      memoryStore.products[index] = updated;
      return res.status(200).json({ success: true, message: 'Product updated', product: updated });
    }

    let product = await Product.findOne({ _id: req.params.id, tenantId });
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    const updateData = { ...req.body };
    if (nameVal) {
      updateData.name = nameVal;
      updateData.title = nameVal;
    }
    if (barcodeVal) {
      updateData.barcode = barcodeVal.toUpperCase();
      updateData.sku = barcodeVal.toUpperCase();
    }
    if (priceVal !== undefined) {
      updateData.salePrice = Number(priceVal);
      updateData.price = Number(priceVal);
    }
    if (updateData.costPrice !== undefined) updateData.costPrice = Number(updateData.costPrice);
    if (stockVal !== undefined) {
      updateData.stock = Number(stockVal);
      updateData.stockQuantity = Number(stockVal);
    }
    if (alertVal !== undefined) {
      updateData.minStockAlert = Number(alertVal);
      updateData.lowStockAlert = Number(alertVal);
    }
    if (updateData.businessType) {
      updateData.businessType = updateData.businessType.toUpperCase();
    }
    if (updateData.stripsPerBox !== undefined) updateData.stripsPerBox = Number(updateData.stripsPerBox) || 1;
    if (updateData.tabletsPerStrip !== undefined) updateData.tabletsPerStrip = Number(updateData.tabletsPerStrip) || 1;
    if (updateData.maxDiscountPercent !== undefined) updateData.maxDiscountPercent = Number(updateData.maxDiscountPercent) || 0;
    if (updateData.isAvailable !== undefined) updateData.isAvailable = !(updateData.isAvailable === false || updateData.isAvailable === 'false');
    if (updateData.expiryDate === '' || updateData.expiryDate === 'null') updateData.expiryDate = null;
    if (normalizedVariants !== undefined) updateData.variants = normalizedVariants;
    if (parsedServingOptions !== undefined) updateData.servingOptions = parsedServingOptions;
    if (parsedAddons !== undefined) updateData.addons = parsedAddons;

    if (req.file) {
      const uploaded = await uploadToCloud(req.file.buffer, req.file.originalname, req.file.mimetype, 'products');
      updateData.image = uploaded.url;
    }

    product = await Product.findOneAndUpdate({ _id: req.params.id, tenantId }, updateData, { new: true });
    res.status(200).json({ success: true, message: 'Product updated successfully', product });
  } catch (error) {
    next(error);
  }
};

const deleteProduct = async (req, res, next) => {
  try {
    const tenantId = req.user.tenantId;

    if (isMemoryMode()) {
      const index = memoryStore.products.findIndex((p) => p._id === req.params.id && p.tenantId === tenantId);
      if (index === -1) {
        return res.status(404).json({ success: false, message: 'Product not found' });
      }
      memoryStore.products.splice(index, 1);
      return res.status(200).json({ success: true, message: 'Product removed from catalog' });
    }

    const product = await Product.findOne({ _id: req.params.id, tenantId });
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }
    await product.deleteOne();
    res.status(200).json({ success: true, message: 'Product removed from catalog' });
  } catch (error) {
    next(error);
  }
};

const getCategories = async (req, res, next) => {
  try {
    const tenantId = req.user?.tenantId || req.tenant?._id;
    let bType = req.query?.businessType || req.user?.businessType;

    if (!bType && tenantId) {
      if (isMemoryMode()) {
        const t = (memoryStore.tenants || []).find(
          (x) => x && (x._id || '').toString() === tenantId.toString()
        );
        bType = t?.businessType;
      } else {
        const t = await Tenant.findById(tenantId).select('businessType');
        bType = t?.businessType;
      }
    }

    const normalizedType = normalizeBusinessType(bType);
    const standardCategories = INDUSTRY_CATEGORIES[normalizedType] || INDUSTRY_CATEGORIES.GENERAL_STORE;

    let customCategories = [];

    if (isMemoryMode()) {
      const productCats = (memoryStore.products || [])
        .filter((p) => p && (!tenantId || (p.tenantId || '').toString() === tenantId.toString()))
        .map((p) => p.category)
        .filter(Boolean);

      const savedCategoryDocs = (memoryStore.categories || [])
        .filter((c) => c && (!tenantId || (c.tenantId || '').toString() === tenantId.toString()))
        .map((c) => c.name)
        .filter(Boolean);

      customCategories = [...productCats, ...savedCategoryDocs];
    } else {
      const [productCats, savedCategoryDocs] = await Promise.all([
        Product.distinct('category', { status: 'active', tenantId }),
        Category.distinct('name', { tenantId }),
      ]);
      customCategories = [...(productCats || []), ...(savedCategoryDocs || [])].filter(Boolean);
    }

    const allCategories = Array.from(new Set([...standardCategories, ...customCategories])).filter(Boolean);

    res.status(200).json({
      success: true,
      businessType: normalizedType,
      categories: allCategories,
    });
  } catch (error) {
    next(error);
  }
};

const createCategory = async (req, res, next) => {
  try {
    const tenantId = req.user.tenantId;
    const { name, color, description, businessType } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Category name is required' });
    }
    const cleanName = name.trim();
    const bType = normalizeBusinessType(businessType || req.user?.businessType);

    if (isMemoryMode()) {
      if (!Array.isArray(memoryStore.categories)) memoryStore.categories = [];
      const exists = memoryStore.categories.find(
        (c) => c && c.name && c.name.toLowerCase() === cleanName.toLowerCase() && (c.tenantId || '').toString() === (tenantId || '').toString()
      );
      if (exists) {
        return res.status(400).json({ success: false, message: `Category "${cleanName}" already exists in your store` });
      }
      const newCat = {
        _id: `cat_${Date.now()}`,
        name: cleanName,
        tenantId,
        businessType: bType,
        color: color || '#3b82f6',
        description: description || '',
        createdAt: new Date(),
      };
      memoryStore.categories.push(newCat);
      return res.status(201).json({ success: true, message: 'Category created successfully', category: newCat });
    }

    const existingCat = await Category.findOne({ name: cleanName, tenantId });
    if (existingCat) {
      return res.status(400).json({ success: false, message: `Category "${cleanName}" already exists in your store` });
    }

    const category = await Category.create({
      name: cleanName,
      tenantId,
      businessType: bType,
      color: color || '#3b82f6',
      description: description || '',
    });

    res.status(201).json({ success: true, message: 'Category created successfully', category });
  } catch (error) {
    next(error);
  }
};

// @desc    Get All Products at or below Low Stock Threshold
// @route   GET /api/products/low-stock
// @access  Private (Store Admin, Cashier)
const getLowStockProducts = async (req, res, next) => {
  try {
    const tenantId = req.user.tenantId;
    const { businessType } = req.query;

    if (isMemoryMode()) {
      let items = memoryStore.products.filter(
        (p) =>
          p &&
          p.status === 'active' &&
          (!tenantId || (p.tenantId || '').toString() === tenantId.toString())
      );

      if (businessType && businessType !== 'All') {
        const normBType = normalizeBusinessType(businessType);
        items = items.filter(
          (p) => (p.businessType || 'GENERAL_STORE').toUpperCase() === normBType.toUpperCase()
        );
      }

      items = items.filter((p) => {
        const threshold = Number(p.lowStockAlert || p.lowStockThreshold || 5);
        const stock = Number(p.stock !== undefined ? p.stock : p.stockQuantity || 0);
        if (stock <= threshold) return true;
        if (Array.isArray(p.variants) && p.variants.length > 0) {
          return p.variants.some((v) => Number(v.stock !== undefined ? v.stock : v.stockQuantity || 0) <= Math.max(Math.floor(threshold / 2), 2));
        }
        return false;
      }).sort((a, b) => Number(a.stockQuantity || 0) - Number(b.stockQuantity || 0));

      return res.status(200).json({
        success: true,
        count: items.length,
        items,
        products: items,
      });
    }

    const query = {
      tenantId,
      status: 'active',
      $expr: { $lte: ['$stockQuantity', '$lowStockAlert'] },
    };

    if (businessType && businessType !== 'All') {
      query.businessType = normalizeBusinessType(businessType);
    }

    const items = await Product.find(query)
      .sort({ stockQuantity: 1 })
      .select('title name sku barcode category stockQuantity stock lowStockAlert lowStockThreshold costPrice price sellingPrice image imageUrl businessType variants');

    res.status(200).json({
      success: true,
      count: items.length,
      items,
      products: items,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Quick Restock Incoming Units & Update Wholesale Cost
// @route   PATCH /api/products/:id/restock
// @access  Private (Store Admin)
const quickRestock = async (req, res, next) => {
  try {
    const tenantId = req.user.tenantId;
    const { quantityToAdd, newCostPrice } = req.body;

    const qty = Number(quantityToAdd);
    if (isNaN(qty) || qty <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid incoming restock quantity greater than 0.',
      });
    }

    if (isMemoryMode()) {
      const product = memoryStore.products.find(
        (p) => p._id === req.params.id && (!tenantId || p.tenantId === tenantId)
      );

      if (!product) {
        return res.status(404).json({ success: false, message: 'Product not found in this store catalog.' });
      }

      product.stockQuantity += qty;
      if (product.stock !== undefined) {
        product.stock = product.stockQuantity;
      }
      if (newCostPrice !== undefined && !isNaN(Number(newCostPrice)) && Number(newCostPrice) >= 0) {
        product.costPrice = Number(newCostPrice);
      }
      if (Array.isArray(product.variants) && product.variants.length > 0) {
        const perVar = Math.max(1, Math.ceil(qty / product.variants.length));
        product.variants.forEach((v) => {
          v.stockQuantity = Number(v.stockQuantity || 0) + perVar;
          if (v.stock !== undefined) v.stock = v.stockQuantity;
        });
      }

      return res.status(200).json({
        success: true,
        message: `Successfully restocked +${qty} units of "${product.title}". New stock: ${product.stockQuantity}`,
        product,
      });
    }

    const product = await Product.findOne({ _id: req.params.id, tenantId });

    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found in this store catalog.' });
    }

    product.stockQuantity = (Number(product.stockQuantity) || 0) + qty;
    if (newCostPrice !== undefined && !isNaN(Number(newCostPrice)) && Number(newCostPrice) >= 0) {
      product.costPrice = Number(newCostPrice);
    }

    if (Array.isArray(product.variants) && product.variants.length > 0) {
      const len = product.variants.length;
      const baseShare = Math.floor(qty / len);
      const remainder = qty % len;
      const sortedIndices = product.variants
        .map((v, i) => ({ i, stock: Number(v.stockQuantity || 0) }))
        .sort((a, b) => a.stock - b.stock)
        .map((x) => x.i);

      sortedIndices.forEach((idx, rank) => {
        const addAmt = baseShare + (rank < remainder ? 1 : 0);
        if (addAmt > 0) {
          product.variants[idx].stockQuantity =
            (Number(product.variants[idx].stockQuantity) || 0) + addAmt;
        }
      });
    }

    await product.save();

    res.status(200).json({
      success: true,
      message: `Successfully restocked +${qty} units of "${product.title}". New stock: ${product.stockQuantity}`,
      product,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Seed / Load authentic Pakistani demo retail products
// @route   POST /api/products/seed-dummy
// @access  Private (Store Owner / Admin)
const seedDummyProducts = async (req, res, next) => {
  try {
    const tenantId = req.user.tenantId;
    if (!tenantId) {
      return res.status(400).json({ success: false, message: 'Tenant ID required for seeding demo catalog' });
    }
    let bType = req.body.businessType || req.query.businessType || req.user?.businessType;
    if (!bType && tenantId) {
      if (isMemoryMode()) {
        const t = (memoryStore.tenants || []).find(
          (x) => x && (x._id || '').toString() === tenantId.toString()
        );
        bType = t?.businessType;
      } else {
        const t = await Tenant.findById(tenantId).select('businessType');
        bType = t?.businessType;
      }
    }
    bType = normalizeBusinessType(bType);
    const isForce = req.body?.force === true || req.query?.force === 'true' || req.body?.overwrite === true;

    if (isMemoryMode()) {
      const matchTenant = (p) => p && (p.tenantId || '').toString() === tenantId.toString();
      const existing = memoryStore.products.filter(
        (p) => p.status === 'active' && matchTenant(p)
      );
      const existingOfThisType = existing.filter(
        (p) => (p.businessType || 'GENERAL_STORE').toUpperCase() === bType.toUpperCase()
      );

      if (existingOfThisType.length === 0 || isForce) {
        const dummy = getDummyProducts(tenantId, bType);
        const existingSkus = new Set(existing.map((p) => (p.sku || p.barcode || '').toUpperCase()));
        const toAdd = dummy.filter((d) => !existingSkus.has((d.sku || d.barcode || '').toUpperCase()));
        (toAdd.length > 0 ? toAdd : dummy).forEach((p) => memoryStore.products.push(p));
      }
      const updated = memoryStore.products.filter(
        (p) => p.status === 'active' && matchTenant(p)
      );
      return res.status(200).json({
        success: true,
        message: `Dummy ${bType} products seeded successfully`,
        count: updated.length,
        products: updated,
      });
    }

    const existingCount = await Product.countDocuments({
      tenantId,
      status: 'active',
      businessType: bType,
    });
    if (existingCount === 0 || isForce) {
      const dummy = getDummyProducts(tenantId, bType).map((p) => {
        const { _id, ...rest } = p;
        return rest;
      });
      if (isForce) {
        for (const item of dummy) {
          await Product.updateOne(
            { tenantId, sku: item.sku },
            { $set: item },
            { upsert: true }
          );
        }
      } else {
        await Product.insertMany(dummy);
      }
    }

    const currentProducts = await Product.find({ tenantId, status: 'active' });
    res.status(200).json({
      success: true,
      message: `Dummy ${bType} products seeded successfully`,
      count: currentProducts.length,
      products: currentProducts,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getProducts,
  getProductById,
  getProductBySku,
  getLowStockProducts,
  quickRestock,
  createProduct,
  updateProduct,
  deleteProduct,
  getCategories,
  createCategory,
  seedDummyProducts,
  INDUSTRY_CATEGORIES,
};
