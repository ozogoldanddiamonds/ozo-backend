const axios = require("axios");
const cloudinary = require("../cloudinaryconfig");

const sendSchemeInstallmentInvoiceWhatsApp = async ({
  phone,
  customerName,
  payment,
  subscription,
  receiptBuffer,
}) => {
  try {
    // =====================================
    // ENVIRONMENT CONFIGURATION
    // =====================================

    const baseUrl = process.env.BUDDY_BASE_URL?.trim();
    const apiToken = process.env.BUDDY_API_TOKEN?.trim();
    const phoneNumberId = process.env.BUDDY_PHONE_NUMBER_ID?.trim();

    const templateName =
      process.env.SCHEME_PAYMENT_WHATSAPP_TEMPLATE_NAME?.trim() ||
      "scheme_payment_receipt";

    const language =
      process.env.SCHEME_PAYMENT_WHATSAPP_TEMPLATE_LANGUAGE?.trim() || "en_US";

    if (!baseUrl) throw new Error("BUDDY_BASE_URL is missing");
    if (!apiToken) throw new Error("BUDDY_API_TOKEN is missing");
    if (!phoneNumberId) throw new Error("BUDDY_PHONE_NUMBER_ID is missing");

    if (!receiptBuffer || !Buffer.isBuffer(receiptBuffer)) {
      throw new Error("Valid scheme payment receipt PDF Buffer is required");
    }

    if (!payment || !subscription) {
      throw new Error("Payment and subscription details are required");
    }

    // =====================================
    // PHONE NUMBER VALIDATION
    // =====================================

    let cleanedPhone = String(phone || "").replace(/\D/g, "");

    if (cleanedPhone.length === 10) {
      cleanedPhone = `91${cleanedPhone}`;
    } else if (cleanedPhone.length !== 12 || !cleanedPhone.startsWith("91")) {
      throw new Error("Invalid Indian WhatsApp mobile number");
    }

    // =====================================
    // FORMAT HELPERS
    // =====================================

    const toTitleCase = (value) => {
      if (!value) return "-";

      return String(value)
        .toLowerCase()
        .replace(/\b\w/g, (char) => char.toUpperCase());
    };

    const formatDate = (date) => {
      if (!date) return "-";

      const parsedDate = new Date(date);

      if (Number.isNaN(parsedDate.getTime())) return "-";

      return parsedDate.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      });
    };

    const getOrdinalSuffix = (number) => {
      if (number % 100 >= 11 && number % 100 <= 13) {
        return "th";
      }

      switch (number % 10) {
        case 1:
          return "st";
        case 2:
          return "nd";
        case 3:
          return "rd";
        default:
          return "th";
      }
    };

    const getOrdinal = (number) => {
      return `${number}${getOrdinalSuffix(number)}`;
    };

    // =====================================
    // NEXT INSTALLMENT DETAILS
    // =====================================

    const nextInstallmentNo = Number(payment.monthNo) + 1;

    const hasNextInstallment =
      Number(subscription.remainingInstallments) > 0 &&
      nextInstallmentNo <= Number(subscription.totalInstallments);

    const nextInstallment = hasNextInstallment
      ? `${getOrdinal(nextInstallmentNo)} Installment`
      : "Completed";

    const nextDueDate = hasNextInstallment
      ? formatDate(subscription.nextDueDate)
      : "-";

    const nextInstallmentAmount = hasNextInstallment
      ? String(subscription.monthlyAmount)
      : "0";

    // =====================================
    // RECEIPT NUMBER
    // =====================================

    const receiptNo =
      payment.receiptNo || `SCH-${String(payment._id).slice(-8).toUpperCase()}`;

    const safeReceiptNo = receiptNo.replace(/[^a-zA-Z0-9_-]/g, "_");

    // =====================================
    // UPLOAD PDF TO CLOUDINARY
    // =====================================

    const uploadResult = await new Promise((resolve, reject) => {
      cloudinary.uploader
        .upload_stream(
          {
            folder: "ozo/scheme-receipts",
            public_id: `${safeReceiptNo}.pdf`,
            resource_type: "raw",
            overwrite: true,
            unique_filename: false,
          },
          (error, result) => {
            if (error) {
              return reject(error);
            }

            if (!result?.secure_url) {
              return reject(
                new Error("Cloudinary did not return receipt PDF URL"),
              );
            }

            resolve(result);
          },
        )
        .end(receiptBuffer);
    });

    const receiptUrl = uploadResult.secure_url;

    console.log("Scheme Receipt Uploaded:", receiptUrl);

    // =====================================
    // WHATSAPP TEMPLATE PAYLOAD
    // =====================================

    const payload = {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: `+${cleanedPhone}`,
      type: "template",

      template: {
        name: templateName,

        language: {
          code: language,
        },

        components: [
          // DOCUMENT HEADER
          {
            type: "header",
            parameters: [
              {
                type: "document",
                document: {
                  link: receiptUrl,
                  filename: `OZO_Scheme_Receipt_${safeReceiptNo}.pdf`,
                },
              },
            ],
          },

          // BODY VARIABLES - 10 PARAMETERS
          {
            type: "body",
            parameters: [
              // {{1}} Customer Name
              {
                type: "text",
                text: String(customerName || "Customer"),
              },

              // {{2}} Receipt Number
              {
                type: "text",
                text: String(receiptNo),
              },

              // {{3}} Scheme Name
              {
                type: "text",
                text: toTitleCase(subscription.schemeName),
              },

              // {{4}} Current Installment
              {
                type: "text",
                text: `${getOrdinal(Number(payment.monthNo))} Installment`,
              },

              // {{5}} Paid Amount
              {
                type: "text",
                text: String(payment.amount),
              },

              // {{6}} Payment Date
              {
                type: "text",
                text: formatDate(payment.paymentDate),
              },

              // {{7}} Payment Mode
              {
                type: "text",
                text: toTitleCase(payment.paymentMode),
              },

              // {{8}} Next Installment
              {
                type: "text",
                text: nextInstallment,
              },

              // {{9}} Next Due Date
              {
                type: "text",
                text: nextDueDate,
              },

              // {{10}} Next Installment Amount
              {
                type: "text",
                text: nextInstallmentAmount,
              },
            ],
          },
        ],
      },
    };

    // =====================================
    // SEND WHATSAPP MESSAGE
    // =====================================

    const endpoint = `${baseUrl.replace(/\/+$/, "")}/whatsapp/${phoneNumberId}/messages`;

    const response = await axios.post(endpoint, payload, {
      headers: {
        Authorization: `Bearer ${apiToken}`,
        "Content-Type": "application/json",
      },
      timeout: 20000,
    });

    console.log("Scheme Payment WhatsApp Response:", response.data);

    if (!response.data?.messages || !response.data.messages.length) {
      throw new Error(
        response.data?.message ||
          "WhatsApp gateway did not return a message ID",
      );
    }

    return {
      success: true,
      message: "Scheme payment receipt WhatsApp sent successfully",
      messageId: response.data.messages[0].id,
      receiptUrl,
      cloudinaryPublicId: uploadResult.public_id,
      response: response.data,
    };
  } catch (error) {
    console.error("Scheme Payment WhatsApp Error:", {
      message: error.message,
      status: error.response?.status,
      response: error.response?.data,
    });

    throw new Error(
      error.response?.data?.error?.message ||
        error.response?.data?.message ||
        error.message ||
        "Unable to send scheme payment receipt WhatsApp",
    );
  }
};

module.exports = sendSchemeInstallmentInvoiceWhatsApp;
