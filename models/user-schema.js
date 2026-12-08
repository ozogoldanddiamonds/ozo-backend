const mongoose = require("mongoose");

const userSchemeSchema = new mongoose.Schema(
    {
        user: {type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true},
        scheme: {type: mongoose.Schema.Types.ObjectId, ref: "Scheme", required: true, index: true},
        schemeName: {type: String, required: true},
        schemeAmount: {type: Number, required: true},
        monthlyAmount: {type: Number, required: true},
        durationMonths: {type: Number, required: true},
        userPayMonths: {type: Number, required: true},
        companyPayMonths: {type: Number, required: true},
        startDate: {type: Date, default: null},
        nextDueDate: {type: Date, default: null},
        maturityDate: {type: Date, default: null},
        totalInstallments: {type: Number, required: true},
        paidInstallments: {type: Number, default: 0},
        remainingInstallments: {type: Number, required: true},
        totalPaidAmount: {type: Number, default: 0},
        companyContribution: {type: Number, default: 0},
        status: {type: String, enum: ["ACTIVE", "COMPLETED", "MATURED", "CANCELLED", "DEFAULTED"], default: "ACTIVE"},
        remarks: {type: String, default: ""}
    },
    {timestamps: true}
);

module.exports = mongoose.model("UserScheme", userSchemeSchema);
