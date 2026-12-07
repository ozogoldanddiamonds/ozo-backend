const mongoose = require("mongoose");
const SupplierPurchaseItem = require("../models/supplier-purchase-items");
const SupplierPurchase = require("../models/supplier-purchase");
const Product = require("../models/product");
const SupplierPurchaseReturn = require("../models/supplier-purchase-return");

// =====================================================
// CREATE SUPPLIER PURCHASE ITEM
// =====================================================
exports.createSupplierPurchaseItem = async (req, res) => {
    try {
        const {purchase, product, variantId, quantity, purchasePrice, supplierProductCode, batchNumber, discount, tax, totalAmount, notes} = req.body;
        if (!purchase) {
            return res.status(400).json({success: false, message: "Purchase is required"});
        }
        if (!product) {
            return res.status(400).json({success: false, message: "Product is required"});
        }
        if (!variantId) {
            return res.status(400).json({success: false, message: "Variant is required"});
        }
        const purchaseQuantity = Number(quantity);
        if (!purchaseQuantity || purchaseQuantity < 1) {
            return res.status(400).json({success: false, message: "Quantity must be greater than 0"});
        }
        const purchaseExists = await SupplierPurchase.findById(purchase);
        if (!purchaseExists) {
            return res.status(404).json({success: false, message: "Supplier Purchase not found"});
        }
        const existingProduct = await Product.findById(product);
        if (!existingProduct) {
            return res.status(404).json({success: false, message: "Product not found"});
        }
        const selectedVariant = existingProduct.variants.find((variant) => String(variant._id) === String(variantId));
        if (!selectedVariant) {
            return res.status(404).json({success: false, message: "Variant not found in selected product"});
        }
        const existingItem = await SupplierPurchaseItem.findOne({purchase: purchase, product: product, variantId: selectedVariant._id});
        console.log("SUPPLIER PURCHASE PRODUCT:", existingProduct._id.toString());
        console.log("REQUEST VARIANT ID:", variantId);
        console.log("SELECTED VARIANT ID:", selectedVariant._id.toString());
        if (existingItem) {
            return res.status(400).json({success: false, message: "This product variant is already added to this purchase"});
        }
        const newItem = await SupplierPurchaseItem.create({
            purchase: purchase,
            product: product,
            variantId: selectedVariant._id,
            quantity: purchaseQuantity,
            availableQuantity: purchaseQuantity,
            purchasePrice: Number(purchasePrice) || 0,
            supplierProductCode: supplierProductCode || "",
            batchNumber: batchNumber || "",
            discount: Number(discount) || 0,
            tax: Number(tax) || 0,
            totalAmount: Number(totalAmount) || 0,
            notes: notes || ""
        });
        const oldStock = Number(selectedVariant.stock) || 0;
        const newStock = oldStock + purchaseQuantity;
        selectedVariant.stock = newStock;
        await existingProduct.save();
        const populatedItem = await SupplierPurchaseItem.findById(newItem._id).populate("purchase").populate("product");
        return res
            .status(201)
            .json({
                success: true,
                message: "Supplier Purchase Item created and product stock updated successfully",
                data: populatedItem,
                stock: {previousStock: oldStock, purchasedQuantity: purchaseQuantity, currentStock: newStock}
            });
    } catch (error) {
        console.error("Create Supplier Purchase Item Error:", error);
        return res.status(500).json({success: false, message: error.message});
    }
};

// =====================================================
// GET ALL SUPPLIER PURCHASE ITEMS
// =====================================================

exports.getAllSupplierPurchaseItems = async (req, res) => {
    try {
        const items = await SupplierPurchaseItem.find()
            .populate({path: "purchase", populate: {path: "supplier"}})
            .populate("product")
            .sort({createdAt: -1});

        const itemIds = items.map((item) => item._id);

        // Fetch all return records for these purchase items
        const returnRecords = await SupplierPurchaseReturn.find({purchaseItem: {$in: itemIds}, status: "RETURNED"})
            .populate("supplier", "name companyName phone")
            .populate("product", "name")
            .sort({returnedAt: -1})
            .lean();

        // Group returns by purchase item
        const returnMap = {};

        returnRecords.forEach((record) => {
            const key = record.purchaseItem.toString();

            if (!returnMap[key]) {
                returnMap[key] = [];
            }

            returnMap[key].push(record);
        });

        // Attach return history to each item
        const updatedItems = items.map((item) => {
            const itemObject = item.toObject();

            itemObject.returns = returnMap[item._id.toString()] || [];

            return itemObject;
        });

        return res.status(200).json({success: true, count: updatedItems.length, data: updatedItems});
    } catch (error) {
        console.log("Get All Supplier Purchase Items Error:", error);

        return res.status(500).json({success: false, message: error.message});
    }
};

// getbyid
exports.getSupplierPurchaseItemById = async (req, res) => {
    try {
        const {id} = req.params;

        const item = await SupplierPurchaseItem.findById(id)
            .populate({path: "purchase", populate: {path: "supplier"}})
            .populate("product");

        if (!item) {
            return res.status(404).json({success: false, message: "Supplier purchase item not found"});
        }

        // Fetch return history for this item
        const returnRecords = await SupplierPurchaseReturn.find({purchaseItem: item._id, status: "RETURNED"})
            .populate("supplier", "name companyName phone")
            .populate("product", "name")
            .sort({returnedAt: -1})
            .lean();

        const itemObject = item.toObject();

        itemObject.returns = returnRecords;

        return res.status(200).json({success: true, data: itemObject});
    } catch (error) {
        console.log("Get Supplier Purchase Item By ID Error:", error);

        return res.status(500).json({success: false, message: error.message});
    }
};

// =====================================================
// GET ITEMS BY PURCHASE
// =====================================================

exports.getPurchaseItemsByPurchase = async (req, res) => {
    try {
        const {purchaseId} = req.params;

        const purchase = await SupplierPurchase.findById(purchaseId);

        if (!purchase) {
            return res.status(404).json({
                success: false,

                message: "Supplier purchase not found"
            });
        }

        const items = await SupplierPurchaseItem.find({purchase: purchaseId}).populate("product").sort({createdAt: 1});

        return res.status(200).json({
            success: true,

            count: items.length,

            data: items
        });
    } catch (error) {
        console.log(error);

        return res.status(500).json({
            success: false,

            message: error.message
        });
    }
};

// =====================================================
// GET PURCHASE ITEMS BY PRODUCT
// =====================================================

exports.getPurchaseItemsByProduct = async (req, res) => {
    try {
        const {productId} = req.params;

        const product = await Product.findById(productId);

        if (!product) {
            return res.status(404).json({
                success: false,

                message: "Product not found"
            });
        }

        const items = await SupplierPurchaseItem.find({product: productId})
            .populate({path: "purchase", populate: {path: "supplier"}})
            .populate("product")
            .sort({createdAt: -1});

        return res.status(200).json({
            success: true,

            count: items.length,

            data: items
        });
    } catch (error) {
        console.log(error);

        return res.status(500).json({
            success: false,

            message: error.message
        });
    }
};

// =====================================================
// GET PURCHASE ITEMS BY VARIANT
// =====================================================

exports.getPurchaseItemsByVariant = async (req, res) => {
    try {
        const {variantId} = req.params;

        const items = await SupplierPurchaseItem.find({variantId})
            .populate({path: "purchase", populate: {path: "supplier"}})
            .populate("product")
            .sort({createdAt: -1});

        return res.status(200).json({
            success: true,

            count: items.length,

            data: items
        });
    } catch (error) {
        console.log(error);

        return res.status(500).json({
            success: false,

            message: error.message
        });
    }
};

// =====================================================
// UPDATE SUPPLIER PURCHASE ITEM
// =====================================================

exports.updateSupplierPurchaseItem = async (req, res) => {
    const session = await mongoose.startSession();

    try {
        let responseData = null;

        await session.withTransaction(async () => {
            const {id} = req.params;

            const {purchase, product, variantId, quantity, purchasePrice, supplierProductCode, batchNumber, discount, tax, totalAmount, notes} = req.body;

            // =====================================
            // 1. FIND SUPPLIER PURCHASE ITEM
            // =====================================

            if (!mongoose.Types.ObjectId.isValid(id)) {
                throw new Error("Invalid supplier purchase item ID");
            }

            const item = await SupplierPurchaseItem.findById(id).session(session);

            if (!item) {
                throw new Error("Supplier purchase item not found");
            }

            // =====================================
            // 2. CAPTURE OLD VALUES
            // IMPORTANT: BEFORE UPDATING
            // =====================================

            const oldProductId = item.product.toString();

            const oldVariantId = item.variantId.toString();

            const oldQuantity = Number(item.quantity || 0);

            const oldAvailableQuantity = Number(item.availableQuantity || 0);

            // =====================================
            // 3. RESOLVE FINAL IDS
            // =====================================

            const finalPurchase = purchase ?? item.purchase;

            const finalProduct = product ?? item.product;

            const finalVariantId = variantId ?? item.variantId;

            if (!mongoose.Types.ObjectId.isValid(finalPurchase) || !mongoose.Types.ObjectId.isValid(finalProduct) || !mongoose.Types.ObjectId.isValid(finalVariantId)) {
                throw new Error("Invalid purchase, product, or variant ID");
            }

            // =====================================
            // 4. VALIDATE PURCHASE
            // =====================================

            const purchaseExists = await SupplierPurchase.findById(finalPurchase).session(session);

            if (!purchaseExists) {
                throw new Error("Supplier purchase not found");
            }

            // =====================================
            // 5. FIND PRODUCT
            // =====================================

            const productDoc = await Product.findById(finalProduct).session(session);

            if (!productDoc) {
                throw new Error("Product not found");
            }

            // =====================================
            // 6. FIND SELECTED VARIANT
            // =====================================

            const selectedVariant = productDoc.variants.id(finalVariantId);

            if (!selectedVariant) {
                throw new Error("Selected variant not found in this product");
            }

            // =====================================
            // 7. VALIDATE QUANTITY
            // =====================================

            const finalQuantity = quantity !== undefined ? Number(quantity) : oldQuantity;

            if (!Number.isFinite(finalQuantity) || finalQuantity < 1) {
                throw new Error("Quantity must be at least 1");
            }

            // =====================================
            // 8. PRESERVE SOLD QUANTITY
            // =====================================

            const soldQuantity = Math.max(oldQuantity - oldAvailableQuantity, 0);

            if (finalQuantity < soldQuantity) {
                throw new Error(`Quantity cannot be less than sold quantity (${soldQuantity})`);
            }

            const finalAvailableQuantity = finalQuantity - soldQuantity;

            // =====================================
            // 9. UPDATE ITEM FIELDS
            // =====================================

            item.purchase = finalPurchase;

            item.product = finalProduct;

            item.variantId = finalVariantId;

            item.quantity = finalQuantity;

            item.availableQuantity = finalAvailableQuantity;

            // =====================================
            // 10. PURCHASE PRICE
            // =====================================

            if (purchasePrice !== undefined) {
                const value = Number(purchasePrice);

                if (!Number.isFinite(value) || value < 0) {
                    throw new Error("Valid purchase price is required");
                }

                item.purchasePrice = value;
            }

            // =====================================
            // 11. SUPPLIER PRODUCT CODE
            // =====================================

            if (supplierProductCode !== undefined) {
                item.supplierProductCode = supplierProductCode;
            }

            // =====================================
            // 12. BATCH NUMBER
            // =====================================

            if (batchNumber !== undefined) {
                item.batchNumber = batchNumber;
            }

            // =====================================
            // 13. DISCOUNT
            // =====================================

            if (discount !== undefined) {
                const value = Number(discount);

                if (!Number.isFinite(value) || value < 0) {
                    throw new Error("Discount must be 0 or greater");
                }

                item.discount = value;
            }

            // =====================================
            // 14. TAX
            // =====================================

            if (tax !== undefined) {
                const value = Number(tax);

                if (!Number.isFinite(value) || value < 0) {
                    throw new Error("Tax must be 0 or greater");
                }

                item.tax = value;
            }

            // =====================================
            // 15. TOTAL AMOUNT
            // =====================================

            if (totalAmount !== undefined) {
                const value = Number(totalAmount);

                if (!Number.isFinite(value) || value < 0) {
                    throw new Error("Total amount must be 0 or greater");
                }

                item.totalAmount = value;
            }

            // =====================================
            // 16. NOTES
            // =====================================

            if (notes !== undefined) {
                item.notes = notes?.trim() || "";
            }

            // =====================================
            // 17. UPDATE PRODUCT VARIANT STOCK
            // =====================================

            const sameVariant = oldProductId === finalProduct.toString() && oldVariantId === finalVariantId.toString();

            if (sameVariant) {
                // Same product and variant
                // Update only stock difference

                const stockDifference = finalAvailableQuantity - oldAvailableQuantity;

                if (stockDifference !== 0) {
                    const stockUpdate = await Product.updateOne({_id: finalProduct, "variants._id": finalVariantId}, {$inc: {"variants.$.stock": stockDifference}}, {session});

                    if (stockUpdate.matchedCount === 0) {
                        throw new Error("Variant not found while updating stock");
                    }
                }
            } else {
                // =====================================
                // REMOVE OLD VARIANT STOCK
                // =====================================

                // =====================================
                // REMOVE OLD VARIANT STOCK
                // =====================================

                if (oldAvailableQuantity > 0) {
                    const oldProductDoc = await Product.findById(oldProductId).session(session);

                    if (!oldProductDoc) {
                        throw new Error("Old product not found");
                    }

                    // Check whether old variant ID actually exists
                    const oldVariant = oldProductDoc.variants.id(oldVariantId);

                    if (oldVariant) {
                        if (oldVariant.stock < oldAvailableQuantity) {
                            throw new Error("Insufficient old variant stock");
                        }

                        oldVariant.stock -= oldAvailableQuantity;

                        await oldProductDoc.save({session});
                    } else {
                        // Legacy incorrect variantId
                        console.warn("Old variant ID does not exist in product variants:", oldVariantId);

                        // Do not decrement stock for an invalid old variant ID.
                    }
                }

                // =====================================
                // ADD NEW VARIANT STOCK
                // =====================================

                if (finalAvailableQuantity > 0) {
                    const newStockUpdate = await Product.updateOne({_id: finalProduct, "variants._id": finalVariantId}, {$inc: {"variants.$.stock": finalAvailableQuantity}}, {session});

                    if (newStockUpdate.matchedCount === 0) {
                        throw new Error("Unable to update new variant stock");
                    }
                }
            }

            // =====================================
            // 18. SAVE SUPPLIER PURCHASE ITEM
            // =====================================

            await item.save({session});

            // =====================================
            // 19. RETURN UPDATED ITEM
            // =====================================

            responseData = await SupplierPurchaseItem.findById(item._id)
                .populate({path: "purchase", populate: {path: "supplier"}})
                .populate("product")
                .session(session);
        });

        // =====================================
        // 20. SUCCESS RESPONSE
        // =====================================

        return res.status(200).json({
            success: true,

            message: "Supplier purchase item and product variant updated successfully",

            data: responseData
        });
    } catch (error) {
        console.error("Update Supplier Purchase Item Error:", error);

        return res.status(400).json({
            success: false,

            message: error.message || "Failed to update supplier purchase item"
        });
    } finally {
        await session.endSession();
    }
};

// exports.updateSupplierPurchaseItem = async (
//     req,
//     res
// ) => {

//     try {

//         const { id } =
//             req.params;

//         // ==========================================
//         // REQUEST BODY
//         // ==========================================

//         const {
//             purchase,              // ✅ ADDED
//             product,
//             variantId,
//             quantity,
//             purchasePrice,
//             supplierProductCode,
//             batchNumber,
//             discount,
//             tax,
//             totalAmount,
//             notes
//         } = req.body;

//         // ==========================================
//         // FIND ITEM
//         // ==========================================

//         const item =
//             await SupplierPurchaseItem.findById(id);

//         if (!item) {

//             return res.status(404).json({

//                 success: false,

//                 message:
//                     "Supplier purchase item not found"

//             });

//         }

//         // ==========================================
//         // SUPPLIER PURCHASE UPDATE
//         // ==========================================

//         if (purchase !== undefined) {

//             const purchaseExists =
//                 await SupplierPurchase.findById(
//                     purchase
//                 );

//             if (!purchaseExists) {

//                 return res.status(404).json({

//                     success: false,

//                     message:
//                         "Supplier purchase not found"

//                 });

//             }

//             // ✅ Update Supplier Purchase
//             item.purchase =
//                 purchase;

//         }

//         // ==========================================
//         // PRODUCT UPDATE
//         // ==========================================

//         if (product !== undefined) {

//             const productExists =
//                 await Product.findById(
//                     product
//                 );

//             if (!productExists) {

//                 return res.status(404).json({

//                     success: false,

//                     message:
//                         "Product not found"

//                 });

//             }

//             // If variant is also being updated,
//             // validate it against new product

//             const selectedVariantId =
//                 variantId !== undefined
//                     ? variantId
//                     : item.variantId;

//             const variantExists =
//                 productExists.variants?.some(
//                     variant =>
//                         String(variant._id) ===
//                         String(selectedVariantId)
//                 );

//             if (!variantExists) {

//                 return res.status(404).json({

//                     success: false,

//                     message:
//                         "Variant not found in selected product"

//                 });

//             }

//             item.product =
//                 product;

//         }

//         // ==========================================
//         // VARIANT UPDATE
//         // ==========================================

//         if (variantId !== undefined) {

//             const productId =
//                 product !== undefined
//                     ? product
//                     : item.product;

//             const productExists =
//                 await Product.findById(
//                     productId
//                 );

//             if (!productExists) {

//                 return res.status(404).json({

//                     success: false,

//                     message:
//                         "Product not found"

//                 });

//             }

//             const variantExists =
//                 productExists.variants?.some(
//                     variant =>
//                         String(variant._id) ===
//                         String(variantId)
//                 );

//             if (!variantExists) {

//                 return res.status(404).json({

//                     success: false,

//                     message:
//                         "Variant not found in selected product"

//                 });

//             }

//             item.variantId =
//                 variantId;

//         }

//         // ==========================================
//         // QUANTITY UPDATE
//         // ==========================================

//         if (quantity !== undefined) {

//             const newQuantity =
//                 Number(quantity);

//             if (
//                 !Number.isFinite(newQuantity) ||
//                 newQuantity < 1
//             ) {

//                 return res.status(400).json({

//                     success: false,

//                     message:
//                         "Quantity must be at least 1"

//                 });

//             }

//             // --------------------------------------
//             // Calculate already sold quantity
//             // --------------------------------------

//             const currentQuantity =
//                 Number(item.quantity) || 0;

//             const currentAvailable =
//                 Number(item.availableQuantity) || 0;

//             const soldQuantity =
//                 Math.max(
//                     currentQuantity -
//                     currentAvailable,
//                     0
//                 );

//             // --------------------------------------
//             // New quantity cannot be less than
//             // already sold quantity
//             // --------------------------------------

//             if (
//                 newQuantity <
//                 soldQuantity
//             ) {

//                 return res.status(400).json({

//                     success: false,

//                     message:
//                         `Quantity cannot be less than sold quantity (${soldQuantity})`

//                 });

//             }

//             // --------------------------------------
//             // Update quantity
//             // --------------------------------------

//             item.quantity =
//                 newQuantity;

//             // --------------------------------------
//             // Recalculate available quantity
//             // --------------------------------------

//             item.availableQuantity =
//                 newQuantity -
//                 soldQuantity;

//         }

//         // ==========================================
//         // PURCHASE PRICE
//         // ==========================================

//         if (purchasePrice !== undefined) {

//             const newPurchasePrice =
//                 Number(purchasePrice);

//             if (
//                 !Number.isFinite(
//                     newPurchasePrice
//                 ) ||
//                 newPurchasePrice < 0
//             ) {

//                 return res.status(400).json({

//                     success: false,

//                     message:
//                         "Valid purchase price is required"

//                 });

//             }

//             item.purchasePrice =
//                 newPurchasePrice;

//         }

//         // ==========================================
//         // SUPPLIER PRODUCT CODE
//         // ==========================================

//         if (
//             supplierProductCode !== undefined
//         ) {

//             item.supplierProductCode =
//                 supplierProductCode;

//         }

//         // ==========================================
//         // BATCH NUMBER
//         // ==========================================

//         if (
//             batchNumber !== undefined
//         ) {

//             item.batchNumber =
//                 batchNumber;

//         }

//         // ==========================================
//         // DISCOUNT
//         // ==========================================

//         if (
//             discount !== undefined
//         ) {

//             const newDiscount =
//                 Number(discount);

//             if (
//                 !Number.isFinite(newDiscount) ||
//                 newDiscount < 0
//             ) {

//                 return res.status(400).json({

//                     success: false,

//                     message:
//                         "Discount must be 0 or greater"

//                 });

//             }

//             item.discount =
//                 newDiscount;

//         }

//         // ==========================================
//         // TAX
//         // ==========================================

//         if (
//             tax !== undefined
//         ) {

//             const newTax =
//                 Number(tax);

//             if (
//                 !Number.isFinite(newTax) ||
//                 newTax < 0
//             ) {

//                 return res.status(400).json({

//                     success: false,

//                     message:
//                         "Tax must be 0 or greater"

//                 });

//             }

//             item.tax =
//                 newTax;

//         }

//         // ==========================================
//         // TOTAL AMOUNT
//         // ==========================================

//         if (
//             totalAmount !== undefined
//         ) {

//             const newTotalAmount =
//                 Number(totalAmount);

//             if (
//                 !Number.isFinite(
//                     newTotalAmount
//                 ) ||
//                 newTotalAmount < 0
//             ) {

//                 return res.status(400).json({

//                     success: false,

//                     message:
//                         "Total amount must be 0 or greater"

//                 });

//             }

//             item.totalAmount =
//                 newTotalAmount;

//         }

//         // ==========================================
//         // NOTES
//         // ==========================================

//         if (
//             notes !== undefined
//         ) {

//             item.notes =
//                 notes?.trim() || "";

//         }

//         // ==========================================
//         // SAVE
//         // ==========================================

//         console.log(
//             "ITEM BEFORE SAVE:",
//             item.toObject()
//         );

//         await item.save();

//         console.log(
//             "ITEM AFTER SAVE:",
//             item.toObject()
//         );

//         // ==========================================
//         // POPULATE
//         // ==========================================

//         await item.populate([

//             {
//                 path: "purchase",

//                 populate: {
//                     path: "supplier"
//                 }

//             },

//             {
//                 path: "product"

//             }

//         ]);

//         // ==========================================
//         // SUCCESS
//         // ==========================================

//         return res.status(200).json({

//             success: true,

//             message:
//                 "Supplier purchase item updated successfully",

//             data:
//                 item

//         });

//     }

//     catch (error) {

//         console.log(
//             "Update Supplier Purchase Item Error:",
//             error
//         );

//         return res.status(500).json({

//             success: false,

//             message:
//                 error.message

//         });

//     }

// };

// =====================================================
// DELETE SUPPLIER PURCHASE ITEM
// =====================================================

exports.deleteSupplierPurchaseItem = async (req, res) => {
    try {
        const {id} = req.params;

        const item = await SupplierPurchaseItem.findById(id);

        if (!item) {
            return res.status(404).json({
                success: false,

                message: "Supplier purchase item not found"
            });
        }

        await SupplierPurchaseItem.findByIdAndDelete(id);

        return res.status(200).json({
            success: true,

            message: "Supplier purchase item deleted successfully"
        });
    } catch (error) {
        console.log(error);

        return res.status(500).json({
            success: false,

            message: error.message
        });
    }
};

exports.createSupplierPurchaseReturn = async (req, res) => {
    const session = await mongoose.startSession();

    try {
        const {purchase, purchaseItem, quantity, reason, notes} = req.body;

        if (!purchase || !purchaseItem) {
            return res.status(400).json({success: false, message: "Purchase and Purchase Item are required"});
        }

        const returnQuantity = Number(quantity);

        if (!Number.isInteger(returnQuantity) || returnQuantity < 1) {
            return res.status(400).json({success: false, message: "Return quantity must be a positive whole number"});
        }

        if (!reason || !reason.trim()) {
            return res.status(400).json({success: false, message: "Return reason is required"});
        }

        let responseData;

        await session.withTransaction(async () => {
            // 1. Find purchase
            const purchaseExists = await SupplierPurchase.findById(purchase).session(session);

            if (!purchaseExists) {
                throw new Error("Supplier Purchase not found");
            }

            if (purchaseExists.status !== "RECEIVED") {
                throw new Error("Only received purchases can be returned");
            }

            // 2. Find purchase item
            const item = await SupplierPurchaseItem.findOne({_id: purchaseItem, purchase: purchase}).session(session);

            if (!item) {
                throw new Error("Purchase item not found in this purchase");
            }

            // 3. Validate batch available quantity
            const availableQuantity = Number(item.availableQuantity) || 0;

            if (returnQuantity > availableQuantity) {
                throw new Error(`Cannot return ${returnQuantity} pieces. Only ${availableQuantity} pieces are available in this purchase batch`);
            }

            // 4. Find product and selected variant
            const product = await Product.findById(item.product).session(session);

            if (!product) {
                throw new Error("Product not found");
            }

            const variant = product.variants.find((v) => String(v._id) === String(item.variantId));

            if (!variant) {
                throw new Error("Product variant not found");
            }

            const currentStock = Number(variant.stock) || 0;

            if (returnQuantity > currentStock) {
                throw new Error(`Insufficient product stock. Current variant stock is ${currentStock}`);
            }

            // 5. Calculate return amount
            const purchasePrice = Number(item.purchasePrice) || 0;
            const returnAmount = purchasePrice * returnQuantity;

            // 6. Reduce batch available quantity
            item.availableQuantity = availableQuantity - returnQuantity;

            item.returnedQuantity = (Number(item.returnedQuantity) || 0) + returnQuantity;

            await item.save({session});

            // 7. Reduce product variant stock
            variant.stock = currentStock - returnQuantity;

            await product.save({session});

            // 8. Create return record
            const [returnRecord] = await SupplierPurchaseReturn.create(
                [
                    {
                        purchase: purchaseExists._id,
                        purchaseItem: item._id,
                        supplier: purchaseExists.supplier,
                        product: item.product,
                        variantId: item.variantId,
                        quantity: returnQuantity,
                        returnAmount,
                        reason: reason.trim(),
                        notes: notes || "",
                        status: "RETURNED"
                    }
                ],
                {session}
            );

            responseData = {
                returnRecord,
                stock: {previousStock: currentStock, returnedQuantity: returnQuantity, currentStock: variant.stock},
                purchaseItem: {purchasedQuantity: item.quantity, returnedQuantity: item.returnedQuantity, availableQuantity: item.availableQuantity}
            };
        });

        return res.status(201).json({success: true, message: "Supplier purchase return completed and product stock updated", data: responseData});
    } catch (error) {
        console.error("Supplier Purchase Return Error:", error);

        return res.status(400).json({success: false, message: error.message});
    } finally {
        await session.endSession();
    }
};
