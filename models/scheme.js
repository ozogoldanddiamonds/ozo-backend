const mongoose = require("mongoose");

const schemeSchema = new mongoose.Schema(
    {
        name: {type: String, required: true, trim: true, unique: true},
        amount: {type: Number, required: true, min: 1},
        durationMonths: {type: Number, default: 12, min: 1},
        userPayMonths: {type: Number, default: 11, min: 1},
        companyPayMonths: {type: Number, default: 1, min: 0},
        monthlyAmount: {type: Number, required: true},
        description: {type: String, required: true, trim: true},
        benefits: [{type: String, trim: true}],
        terms: {type: String, trim: true, default: ""},
        isPopular: {type: Boolean, default: false},
        displayOrder: {type: Number, default: 0},
        isActive: {type: Boolean, default: true}
    },
    {timestamps: true}
);

module.exports = mongoose.model("Scheme", schemeSchema);
