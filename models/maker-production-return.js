const mongoose = require("mongoose");

const makerProductionReturnSchema = new mongoose.Schema(
    {
        production: {type: mongoose.Schema.Types.ObjectId, ref: "MakerProduction", required: true},

        productionItem: {type: mongoose.Schema.Types.ObjectId, ref: "MakerProductionItem", required: true},

        product: {type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true},

        variantId: {type: mongoose.Schema.Types.ObjectId, required: true},

        quantity: {type: Number, required: true, min: 1},

        reason: {type: String, required: true, trim: true},

        notes: {type: String, default: ""},

        returnedAt: {type: Date, default: Date.now},

        status: {type: String, enum: ["RETURNED", "CANCELLED"], default: "RETURNED"}
    },
    {timestamps: true}
);

module.exports = mongoose.models.MakerProductionReturn || mongoose.model("MakerProductionReturn", makerProductionReturnSchema);
