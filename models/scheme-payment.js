const mongoose = require("mongoose");

const schemePaymentSchema = new mongoose.Schema(
  {
    subscription: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "UserScheme",
      required: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    monthNo: {
      type: Number,
      required: true,
    },

    amount: {
      type: Number,
      required: true,
    },

    dueDate: {
      type: Date,
      required: true,
    },

    paymentDate: {
      type: Date,
      default: Date.now,
    },

    paymentMode: {
      type: String,
      enum: ["CASH", "UPI", "CARD", "NETBANKING", "ONLINE"],
      required: true,
    },
    gateway: {
      type: String,
      enum: ["PHONEPE", "RAZORPAY", "MANUAL"],
      default: "MANUAL",
    },

    transactionId: {
      type: String,
      default: null,
    },

    gatewayOrderId: {
      type: String,
      default: null,
    },

    gatewayPaymentId: {
      type: String,
      default: null,
    },

    status: {
      type: String,
      enum: ["PENDING", "PAID", "FAILED"],
      default: "PENDING",
    },

    receiptNo: {
      type: String,
      default: null,
    },

    remarks: {
      type: String,
      default: "",
    },
  },

  {
    timestamps: true,
  },
);
// One paid record per subscription installment
schemePaymentSchema.index(
  { subscription: 1, monthNo: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: "PAID",
    },
  },
);

// Prevent duplicate Razorpay payment IDs
schemePaymentSchema.index(
  { gatewayPaymentId: 1 },
  {
    unique: true,
    sparse: true,
  },
);

module.exports = mongoose.model("SchemePayment", schemePaymentSchema);
