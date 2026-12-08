const fs = require("fs");
const path = require("path");
const {PDFDocument, StandardFonts, rgb} = require("pdf-lib");

const generateSchemePaymentReceipt = async ({payment, subscription, customer}) => {
    const templatePath = path.join(process.cwd(), "templates", "OZO_Letter_Head.pdf");

    // Load OZO Letterhead
    const existingPdfBytes = fs.readFileSync(templatePath);
    const pdfDoc = await PDFDocument.load(existingPdfBytes);

    const page = pdfDoc.getPages()[0];
    const {width, height} = page.getSize();

    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    const textColor = rgb(0.15, 0.15, 0.15);
    const mutedColor = rgb(0.4, 0.4, 0.4);
    const lineColor = rgb(0.75, 0.75, 0.75);
    const accentColor = rgb(0.45, 0.3, 0.12);

    // Title Case
    const toTitleCase = (value) => {
        if (!value) return "-";

        return String(value)
            .toLowerCase()
            .replace(/\b\w/g, (char) => char.toUpperCase());
    };

    // Ordinal Formatter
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

    // Date Formatter
    const formatDate = (date) => {
        if (!date) return "-";

        const parsedDate = new Date(date);

        if (Number.isNaN(parsedDate.getTime())) return "-";

        return parsedDate.toLocaleDateString("en-IN", {day: "2-digit", month: "long", year: "numeric"});
    };

    // Draw Text
    const drawText = (text, x, y, size = 9.5, bold = false, color = textColor) => {
        page.drawText(String(text ?? "-"), {x, y, size, font: bold ? boldFont : font, color});
    };

    // Section Heading
    const drawSectionHeading = (text, x, y) => {
        drawText(text, x, y, 11, true, accentColor);
    };

    // Horizontal Divider
    const drawLine = (y) => {
        page.drawLine({start: {x: 45, y}, end: {x: width - 45, y}, thickness: 0.7, color: lineColor});
    };

    // Label + Value
    const drawField = (label, value, x, y, valueX, size = 9.5) => {
        drawText(label, x, y, size, true);
        drawText(value, valueX, y, size);
    };

    // Start Below Letterhead Header
    let y = height - 155;

    // =====================================
    // RECEIPT HEADER
    // =====================================

    drawText("Scheme Installment Payment Receipt", 45, y, 15, true, accentColor);

    y -= 32;

    const receiptNo = payment.receiptNo || `SCH-${String(payment._id).slice(-8).toUpperCase()}`;

    drawField("Receipt No:", receiptNo, 45, y, 145, 9.5);

    drawField("Payment Date:", formatDate(payment.paymentDate), 330, y, 425, 9.5);

    y -= 25;
    drawLine(y);
    y -= 25;

    // =====================================
    // CUSTOMER DETAILS
    // =====================================

    drawSectionHeading("Customer Details", 45, y);

    y -= 25;

    drawField("Customer Name:", toTitleCase(customer.name), 45, y, 165);

    y -= 20;

    drawField("Mobile Number:", customer.phone || customer.mobile || "-", 45, y, 165);

    y -= 25;
    drawLine(y);
    y -= 25;

    // =====================================
    // SCHEME DETAILS
    // =====================================

    drawSectionHeading("Scheme Details", 45, y);

    y -= 25;

    const schemeValueX = 205;

    drawField("Scheme Name:", toTitleCase(subscription.schemeName), 45, y, schemeValueX);

    y -= 20;

    drawField("Scheme Value:", `Rs. ${subscription.schemeAmount}`, 45, y, schemeValueX);

    y -= 20;

    drawField("Monthly Installment:", `Rs. ${subscription.monthlyAmount}`, 45, y, schemeValueX);

    y -= 20;

    drawField("Current Installment:", `${getOrdinal(Number(payment.monthNo))} Installment`, 45, y, schemeValueX);

    y -= 20;

    drawField("Total Installments:", subscription.totalInstallments, 45, y, schemeValueX);

    y -= 20;

    drawField("Paid Installments:", subscription.paidInstallments, 45, y, schemeValueX);

    y -= 20;

    drawField("Remaining Installments:", subscription.remainingInstallments, 45, y, schemeValueX);

    // IMPORTANT: Finish Scheme Details section
    // This spacing prevents heading overlap.
    y -= 25;
    drawLine(y);
    y -= 30;

    // =====================================
    // NEXT INSTALLMENT + PAYMENT DETAILS
    // TWO COLUMN LAYOUT
    // =====================================

    const leftX = 45;
    const rightX = 325;

    const leftValueX = 165;
    const rightValueX = 425;

    const sectionStartY = y;

    // Left and Right Headings
    drawSectionHeading("Next Installment Details", leftX, sectionStartY);

    drawSectionHeading("Payment Details", rightX, sectionStartY);

    // Vertical Divider
    page.drawLine({start: {x: 305, y: sectionStartY + 5}, end: {x: 305, y: sectionStartY - 105}, thickness: 0.7, color: lineColor});

    let leftY = sectionStartY - 27;
    let rightY = sectionStartY - 27;

    // =====================================
    // NEXT INSTALLMENT DETAILS
    // =====================================

    const nextInstallmentNo = Number(payment.monthNo) + 1;

    const hasNextInstallment = Number(subscription.remainingInstallments) > 0 && nextInstallmentNo <= Number(subscription.totalInstallments);

    if (hasNextInstallment) {
        drawField("Next Installment:", `${getOrdinal(nextInstallmentNo)} Installment`, leftX, leftY, leftValueX, 8.5);

        leftY -= 23;

        drawField("Next Due Date:", formatDate(subscription.nextDueDate), leftX, leftY, leftValueX, 8.5);

        leftY -= 23;

        drawField("Installment Amount:", `Rs. ${subscription.monthlyAmount}`, leftX, leftY, leftValueX, 8.5);
    } else {
        drawText("All Installments Completed", leftX, leftY, 9, true);
    }

    // =====================================
    // PAYMENT DETAILS
    // =====================================

    drawField("Paid Amount:", `Rs. ${payment.amount}`, rightX, rightY, rightValueX, 8.5);

    rightY -= 23;

    drawField("Payment Mode:", toTitleCase(payment.paymentMode), rightX, rightY, rightValueX, 8.5);

    rightY -= 23;

    drawField("Transaction ID:", payment.transactionId || "-", rightX, rightY, rightValueX, 7.5);

    rightY -= 23;

    drawText("Payment Status:", rightX, rightY, 8.5, true);

    drawText(toTitleCase(payment.status), rightValueX, rightY, 8.5, true);

    // =====================================
    // FOOTER MESSAGE
    // =====================================

    // =====================================
    // FOOTER MESSAGE - CENTERED & WRAPPED
    // =====================================

    const bottomY = sectionStartY - 125;

    drawLine(bottomY);

    // Footer content
    const footerLines = [
        "Your Golden Journey Begins Here!",
        "Thank You for Joining the OZO Gold Savings Scheme.",
        "We Truly Appreciate Your Trust and Support.",
        "We're delighted to be part of your journey."
    ];

    let footerY = bottomY - 30;

    const footerMaxWidth = width - 150; // Reserve right-side space
    const footerLineGap = 17;

    footerLines.forEach((line, index) => {
        const size = index === 0 ? 12 : 9.5;
        const selectedFont = index === 0 ? boldFont : font;

        const textWidth = selectedFont.widthOfTextAtSize(line, size);

        const x = (width - textWidth) / 2;

        page.drawText(line, {x, y: footerY, size, font: selectedFont, color: accentColor, maxWidth: footerMaxWidth});

        footerY -= footerLineGap;
    });

    // Generate Final PDF
    const pdfBytes = await pdfDoc.save();

    return Buffer.from(pdfBytes);
};

module.exports = generateSchemePaymentReceipt;
