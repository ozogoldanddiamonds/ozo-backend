const User = require("../models/user-login");
const Admin = require("../models/user");
const Maker = require("../models/maker");
const MakerProduction = require("../models/maker-production");
const Supplier = require("../models/supplier");
const SupplierPurchase = require("../models/supplier-purchase");
const UserScheme = require("../models/user-schema");
const Scheme = require("../models/scheme");
const Payment = require("../models/payment");
const Order = require("../models/order");

exports.getAdminDashboard = async (req, res) => {
  try {
    // =====================================
    // DATE RANGES
    // =====================================

    const now = new Date();

    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);

    const tomorrowStart = new Date(todayStart);
    tomorrowStart.setDate(tomorrowStart.getDate() + 1);

    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const nextMonthStart = new Date(now.getFullYear(), now.getMonth() + 1, 1);

    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    // =====================================
    // PARALLEL DASHBOARD QUERIES
    // =====================================

    const [
      totalUsers,
      verifiedUsers,
      totalAdmins,
      activeBranches,
      activeSubBranches,
      totalMakers,
      activeMakers,
      totalSuppliers,
      activeSuppliers,
      totalSchemes,
      activeSchemes,
      schemeSubscriptions,
      activeSubscriptions,
      totalOrders,
      todayOrders,
      monthlyOrders,
      paidOrders,
      pendingOrders,
      orderStatusSummary,
      orderSourceSummary,
      salesRevenue,
      todaySalesRevenue,
      monthlySalesRevenue,
      totalSchemePayments,
      todaySchemeCollection,
      monthlySchemeCollection,
      schemePaymentSummary,
      totalMakerProductions,
      makerProductionSummary,
      totalSupplierPurchases,
      receivedPurchases,
      totalPurchaseAmount,
      pendingPurchaseAmount,
      recentOrders,
      monthlySalesChart,
    ] = await Promise.all([
      // =====================================
      // USERS
      // =====================================

      User.countDocuments({
        accountDeletedAt: null,
      }),

      User.countDocuments({
        accountDeletedAt: null,
        isVerified: true,
      }),

      // =====================================
      // ADMINS / BRANCHES
      // =====================================

      Admin.countDocuments({
        isActive: true,
      }),

      Admin.countDocuments({
        role: "BRANCH",
        status: "ACTIVE",
        isActive: true,
      }),

      Admin.countDocuments({
        role: "SUB_BRANCH",
        status: "ACTIVE",
        isActive: true,
      }),

      // =====================================
      // MAKERS
      // =====================================

      Maker.countDocuments(),

      Maker.countDocuments({
        isActive: true,
      }),

      // =====================================
      // SUPPLIERS
      // =====================================

      Supplier.countDocuments(),

      Supplier.countDocuments({
        isActive: true,
      }),

      // =====================================
      // SCHEMES
      // =====================================

      Scheme.countDocuments(),

      Scheme.countDocuments({
        isActive: true,
      }),

      UserScheme.countDocuments(),

      UserScheme.countDocuments({
        status: "ACTIVE",
      }),

      // =====================================
      // ORDERS
      // =====================================

      Order.countDocuments(),

      Order.countDocuments({
        createdAt: {
          $gte: todayStart,
          $lt: tomorrowStart,
        },
      }),

      Order.countDocuments({
        createdAt: {
          $gte: monthStart,
          $lt: nextMonthStart,
        },
      }),

      Order.countDocuments({
        paymentStatus: "Paid",
      }),

      Order.countDocuments({
        paymentStatus: "Pending",
      }),

      Order.aggregate([
        {
          $group: {
            _id: "$orderStatus",
            count: { $sum: 1 },
          },
        },
        {
          $sort: { count: -1 },
        },
      ]),

      Order.aggregate([
        {
          $group: {
            _id: "$orderSource",
            count: { $sum: 1 },
          },
        },
      ]),

      // =====================================
      // SALES REVENUE
      // PAID ORDERS ONLY
      // =====================================

      Order.aggregate([
        {
          $match: {
            paymentStatus: "Paid",
          },
        },
        {
          $group: {
            _id: null,
            totalRevenue: {
              $sum: "$totalAmount",
            },
          },
        },
      ]),

      Order.aggregate([
        {
          $match: {
            paymentStatus: "Paid",
            createdAt: {
              $gte: todayStart,
              $lt: tomorrowStart,
            },
          },
        },
        {
          $group: {
            _id: null,
            totalRevenue: {
              $sum: "$totalAmount",
            },
          },
        },
      ]),

      Order.aggregate([
        {
          $match: {
            paymentStatus: "Paid",
            createdAt: {
              $gte: monthStart,
              $lt: nextMonthStart,
            },
          },
        },
        {
          $group: {
            _id: null,
            totalRevenue: {
              $sum: "$totalAmount",
            },
          },
        },
      ]),

      // =====================================
      // SCHEME PAYMENTS
      // =====================================

      Payment.countDocuments({
        status: "PAID",
      }),

      Payment.aggregate([
        {
          $match: {
            status: "PAID",
            paymentDate: {
              $gte: todayStart,
              $lt: tomorrowStart,
            },
          },
        },
        {
          $group: {
            _id: null,
            amount: { $sum: "$amount" },
          },
        },
      ]),

      Payment.aggregate([
        {
          $match: {
            status: "PAID",
            paymentDate: {
              $gte: monthStart,
              $lt: nextMonthStart,
            },
          },
        },
        {
          $group: {
            _id: null,
            amount: { $sum: "$amount" },
          },
        },
      ]),

      Payment.aggregate([
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
            amount: { $sum: "$amount" },
          },
        },
      ]),

      // =====================================
      // MAKER PRODUCTION
      // =====================================

      MakerProduction.countDocuments(),

      MakerProduction.aggregate([
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
          },
        },
      ]),

      // =====================================
      // SUPPLIER PURCHASES
      // =====================================

      SupplierPurchase.countDocuments(),

      SupplierPurchase.countDocuments({
        status: "RECEIVED",
      }),

      SupplierPurchase.aggregate([
        {
          $match: {
            status: "RECEIVED",
          },
        },
        {
          $group: {
            _id: null,
            totalAmount: {
              $sum: "$totalAmount",
            },
          },
        },
      ]),

      SupplierPurchase.aggregate([
        {
          $match: {
            paymentStatus: {
              $in: ["PENDING", "PARTIAL"],
            },
            status: {
              $ne: "CANCELLED",
            },
          },
        },
        {
          $group: {
            _id: null,
            totalAmount: {
              $sum: "$totalAmount",
            },
          },
        },
      ]),

      // =====================================
      // RECENT ORDERS
      // =====================================

      Order.find()
        .sort({ createdAt: -1 })
        .limit(10)
        .populate("user", "name phone email")
        .populate("branch", "name")
        .populate("subBranch", "name")
        .select(
          "orderNumber orderSource customerDetails totalAmount paymentStatus orderStatus createdAt",
        )
        .lean(),

      // =====================================
      // LAST 6 MONTHS SALES CHART
      // =====================================

      Order.aggregate([
        {
          $match: {
            paymentStatus: "Paid",
            createdAt: {
              $gte: sixMonthsAgo,
              $lt: nextMonthStart,
            },
          },
        },
        {
          $group: {
            _id: {
              year: { $year: "$createdAt" },
              month: { $month: "$createdAt" },
            },
            totalSales: {
              $sum: "$totalAmount",
            },
            totalOrders: {
              $sum: 1,
            },
          },
        },
        {
          $sort: {
            "_id.year": 1,
            "_id.month": 1,
          },
        },
      ]),
    ]);

    // =====================================
    // RESPONSE
    // =====================================

    return res.status(200).json({
      success: true,
      message: "Admin dashboard data fetched successfully",

      data: {
        // USERS
        users: {
          total: totalUsers,
          verified: verifiedUsers,
          unverified: totalUsers - verifiedUsers,
        },

        // BRANCHES
        branches: {
          totalAdmins,
          activeBranches,
          activeSubBranches,
        },

        // MAKERS
        makers: {
          total: totalMakers,
          active: activeMakers,
          inactive: totalMakers - activeMakers,
        },

        // SUPPLIERS
        suppliers: {
          total: totalSuppliers,
          active: activeSuppliers,
          inactive: totalSuppliers - activeSuppliers,
        },

        // SCHEMES
        schemes: {
          total: totalSchemes,
          active: activeSchemes,
          subscriptions: schemeSubscriptions,
          activeSubscriptions,
        },

        // ORDERS
        orders: {
          total: totalOrders,
          today: todayOrders,
          thisMonth: monthlyOrders,
          paid: paidOrders,
          pending: pendingOrders,
          byStatus: orderStatusSummary,
          bySource: orderSourceSummary,
        },

        // SALES
        sales: {
          totalRevenue: salesRevenue[0]?.totalRevenue || 0,
          todayRevenue: todaySalesRevenue[0]?.totalRevenue || 0,
          monthlyRevenue: monthlySalesRevenue[0]?.totalRevenue || 0,
          monthlyChart: monthlySalesChart,
        },

        // SCHEME COLLECTIONS
        schemePayments: {
          totalPaidPayments: totalSchemePayments,
          todayCollection: todaySchemeCollection[0]?.amount || 0,
          monthlyCollection: monthlySchemeCollection[0]?.amount || 0,
          byStatus: schemePaymentSummary,
        },

        // MAKER PRODUCTION
        makerProduction: {
          total: totalMakerProductions,
          byStatus: makerProductionSummary,
        },

        // SUPPLIER PURCHASES
        supplierPurchases: {
          total: totalSupplierPurchases,
          received: receivedPurchases,
          totalPurchaseAmount: totalPurchaseAmount[0]?.totalAmount || 0,
          pendingPaymentAmount: pendingPurchaseAmount[0]?.totalAmount || 0,
        },

        // RECENT ORDERS
        recentOrders,
      },
    });
  } catch (error) {
    console.error("Admin Dashboard Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch admin dashboard data",
      error: error.message,
    });
  }
};
