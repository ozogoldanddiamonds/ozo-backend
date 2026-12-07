const mongoose = require("mongoose");

const supplierPurchaseReturnSchema = new mongoose.Schema(
    {
        purchase: {type: mongoose.Schema.Types.ObjectId, ref: "SupplierPurchase", required: true},
        purchaseItem: {type: mongoose.Schema.Types.ObjectId, ref: "SupplierPurchaseItem", required: true},
        supplier: {type: mongoose.Schema.Types.ObjectId, ref: "Supplier", required: true},
        product: {type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true},
        variantId: {type: mongoose.Schema.Types.ObjectId, required: true},
        quantity: {type: Number, required: true, min: 1},
        returnAmount: {type: Number, default: 0, min: 0},
        reason: {type: String, required: true, trim: true},
        notes: {type: String, default: ""},
        returnedAt: {type: Date, default: Date.now},
        status: {type: String, enum: ["RETURNED", "CANCELLED"], default: "RETURNED"}
    },
    {timestamps: true}
);

module.exports = mongoose.models.SupplierPurchaseReturn || mongoose.model("SupplierPurchaseReturn", supplierPurchaseReturnSchema);
