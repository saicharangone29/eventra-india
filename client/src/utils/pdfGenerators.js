import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';

function drawSwissHeader(doc, title, subtitle, tag) {
  doc.setFillColor(24, 24, 27);
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text('EVENTRA INDIA', 16, 15);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(subtitle, 16, 22);
  if (tag) {
    doc.setFillColor(6, 95, 70);
    doc.roundedRect(148, 9, 46, 12, 2, 2, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text(tag, 171, 16.5, { align: 'center' });
  }

  doc.setTextColor(24, 24, 27);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(title, 16, 46);
  doc.setDrawColor(228, 228, 231);
  doc.line(16, 51, 194, 51);
}

export async function downloadTicketPDF(ticket, user) {
  const doc = new jsPDF();
  drawSwissHeader(doc, ticket.event?.title || 'Event Entry Pass', 'Official Verified QR E-Ticket', 'CONFIRMED');

  const qrDataUrl = await QRCode.toDataURL(ticket.qrPayload || ticket.ticketCode || 'EVENTRA', {
    width: 220,
    margin: 1
  });
  doc.addImage(qrDataUrl, 'PNG', 140, 60, 52, 52);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(113, 113, 122);
  const rows = [
    ['PASS CODE', ticket.ticketCode],
    ['ATTENDEE', user?.name || ticket.attendee?.name || 'Guest Delegate'],
    ['TIER', `${ticket.tierName} (Qty ${ticket.quantity})`],
    ['SEATS', ticket.seats?.length ? ticket.seats.join(', ') : 'General Admission'],
    ['VENUE', `${ticket.event?.venue?.name || ''}, ${ticket.event?.venue?.city || 'India'}`],
    ['DATE', ticket.event?.startDate ? new Date(ticket.event.startDate).toLocaleString('en-IN') : 'TBA'],
    ['TOTAL PAID', `INR ${(ticket.totalPaid || 0).toLocaleString('en-IN')}`],
    ['STATUS', (ticket.status || 'confirmed').toUpperCase()]
  ];

  let y = 62;
  for (const [label, val] of rows) {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(113, 113, 122);
    doc.text(label, 16, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(24, 24, 27);
    doc.text(String(val), 54, y, { maxWidth: 80 });
    y += 10;
  }

  doc.setDrawColor(228, 228, 231);
  doc.line(16, y + 6, 194, y + 6);
  doc.setFontSize(8.5);
  doc.setTextColor(113, 113, 122);
  doc.text('Present this QR code at the venue entry gate. Cryptographically signed by Eventra India.', 16, y + 14);

  doc.save(`Eventra-Ticket-${ticket.ticketCode}.pdf`);
}

export function downloadTaxInvoicePDF(payment, user) {
  const doc = new jsPDF();
  drawSwissHeader(doc, 'GST Tax Invoice & Receipt', 'Eventra Master Escrow Treasury Pvt. Ltd. • GSTIN 27AABCE9042K1Z8', 'TAX INVOICE');

  let y = 62;
  const info = [
    ['Invoice / TXN ID', payment.transactionId],
    ['Payment Rail', `${(payment.paymentMethod || 'UPI').toUpperCase()} (${payment.gatewayProvider || 'eventra_gateway'})`],
    ['Billed To', `${payment.payerName || user?.name || ''} (${payment.payerEmail || user?.email || ''})`],
    ['Event / Item', payment.event?.title || payment.tierName],
    ['Pass / Seats', `${payment.tierName}${payment.seats?.length ? ` • Seats: ${payment.seats.join(', ')}` : ''}`],
    ['Date Paid', payment.paidAt ? new Date(payment.paidAt).toLocaleString('en-IN') : new Date(payment.createdAt).toLocaleString('en-IN')]
  ];

  doc.setFontSize(10);
  for (const [k, v] of info) {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(113, 113, 122);
    doc.text(k, 16, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(24, 24, 27);
    doc.text(String(v), 62, y, { maxWidth: 130 });
    y += 9;
  }

  y += 6;
  doc.setFillColor(250, 249, 246);
  doc.rect(16, y, 178, 52, 'F');
  doc.setDrawColor(228, 228, 231);
  doc.rect(16, y, 178, 52);

  const lines = [
    ['Base Subtotal', `INR ${(payment.subtotal || 0).toLocaleString('en-IN')}`],
    ['Discount Applied', `-INR ${(payment.discountAmount || 0).toLocaleString('en-IN')}`],
    ['Platform Convenience Fee', `INR ${(payment.platformFee || 0).toLocaleString('en-IN')}`],
    ['GST (18%)', `INR ${(payment.taxAmount || 0).toLocaleString('en-IN')}`],
    ['TOTAL PAID', `INR ${(payment.totalAmount || 0).toLocaleString('en-IN')}`]
  ];

  let ly = y + 10;
  lines.forEach(([label, val], idx) => {
    doc.setFont('helvetica', idx === lines.length - 1 ? 'bold' : 'normal');
    doc.setTextColor(idx === lines.length - 1 ? 6 : 24, idx === lines.length - 1 ? 95 : 24, idx === lines.length - 1 ? 70 : 27);
    doc.text(label, 22, ly);
    doc.text(val, 188, ly, { align: 'right' });
    ly += 9;
  });

  doc.save(`Eventra-Invoice-${payment.transactionId}.pdf`);
}

export function downloadSowContractPDF(rfp) {
  const doc = new jsPDF();
  drawSwissHeader(doc, rfp.deliverableTitle || 'Statement of Work', 'Vendor Escrow Commercial Agreement • India', (rfp.rfpStatus || 'SOW').toUpperCase());

  let y = 62;
  doc.setFontSize(10);
  const meta = [
    ['Contract Ref', rfp.invoiceNumber || rfp.boothCode],
    ['Event', rfp.event?.title || 'Event'],
    ['Organizer', rfp.organizer?.organization || rfp.organizer?.name || 'Organizer'],
    ['Contracted Vendor', rfp.companyName || rfp.vendor?.organization || 'Vendor'],
    ['Escrow Amount', `INR ${(rfp.escrowAmount || rfp.sponsorshipValue || 0).toLocaleString('en-IN')}`],
    ['Settlement Ref', rfp.settlementReference || 'Pending Release']
  ];
  for (const [k, v] of meta) {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(113, 113, 122);
    doc.text(k, 16, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(24, 24, 27);
    doc.text(String(v), 64, y);
    y += 8.5;
  }

  y += 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Statement of Work Clauses', 16, y);
  y += 8;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const clauses = rfp.sowClauses?.length
    ? rfp.sowClauses
    : ['1. Vendor agrees to deliver the specified event scope in accordance with venue timelines and quality standards.'];

  for (const c of clauses) {
    const wrapped = doc.splitTextToSize(c, 176);
    doc.text(wrapped, 16, y);
    y += wrapped.length * 5.2 + 4;
  }

  doc.save(`Eventra-SOW-${rfp.boothCode || 'Contract'}.pdf`);
}

export function downloadAnalyticsCSV(perEventStats = []) {
  const headers = ['Event Title', 'Category', 'City', 'Sold', 'Capacity', 'Fill %', 'Revenue (INR)'];
  const rows = perEventStats.map((e) => [
    `"${(e.title || '').replace(/"/g, '""')}"`,
    `"${e.category || ''}"`,
    `"${e.city || ''}"`,
    e.sold || 0,
    e.capacity || 0,
    e.fillRate || 0,
    e.revenue || 0
  ]);
  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Eventra-Analytics-Report.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadAnalyticsPDF(summary = {}, perEventStats = []) {
  const doc = new jsPDF();
  drawSwissHeader(doc, 'Event Performance & Revenue Report', 'Organizer Analytics Export (INR)', 'REPORT');

  let y = 62;
  doc.setFontSize(10);
  doc.text(`Total Gross Revenue: INR ${(summary.totalRevenue || 0).toLocaleString('en-IN')}`, 16, y);
  doc.text(`Passes Sold: ${summary.totalTicketsSold || 0} / ${summary.totalCapacity || 0} (${summary.avgFillRate || 0}%)`, 16, y + 8);
  doc.text(`Gate Check-Ins: ${summary.checkedInCount || 0}`, 16, y + 16);

  y += 30;
  doc.setFont('helvetica', 'bold');
  doc.text('Event Title', 16, y);
  doc.text('Sold/Cap', 120, y);
  doc.text('Revenue (INR)', 194, y, { align: 'right' });
  doc.line(16, y + 3, 194, y + 3);
  y += 10;

  doc.setFont('helvetica', 'normal');
  for (const ev of perEventStats.slice(0, 15)) {
    doc.text(String(ev.title || '').slice(0, 48), 16, y);
    doc.text(`${ev.sold || 0}/${ev.capacity || 0}`, 120, y);
    doc.text(`INR ${(ev.revenue || 0).toLocaleString('en-IN')}`, 194, y, { align: 'right' });
    y += 8.5;
  }

  doc.save('Eventra-Analytics-Report.pdf');
}
