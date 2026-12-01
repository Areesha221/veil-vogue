import sendEmail from './sendEmail.js';

export const sendOrderConfirmation = async (order, user, options = {}) => {
  try {
    const frontendBase = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
    const isGuest = Boolean(options.isGuest || order.isGuest || !order.user);
    const guestToken = options.guestAccessToken;
    const trackLink = isGuest
      ? `${frontendBase}/track-order?order=${encodeURIComponent(order.orderNumber || '')}${guestToken ? `&token=${encodeURIComponent(guestToken)}` : ''}`
      : `${frontendBase}/profile`;

    const paymentMethodNames = {
      COD: 'Cash on Delivery',
      BANK_TRANSFER: 'Bank Transfer',
      JAZZCASH: 'JazzCash',
      EASYPAISA: 'EasyPaisa',
      NAYAPAY: 'NayaPay',
      STRIPE: 'Stripe'
    };

    const statusColors = { PENDING: '#b45309', PROCESSING: '#2563eb', SHIPPED: '#7c3aed', DELIVERED: '#059669', CANCELLED: '#dc2626' };
    const paymentDisplay = paymentMethodNames[order.paymentMethod] || order.paymentMethod || 'Not specified';
    const statusColor = statusColors[order.orderStatus] || '#374151';

    const itemsPrice = Number(order.itemsPrice ?? order.subtotal ?? 0);
    const discountPrice = Number(order.discountPrice ?? order.discount ?? 0);
    const shippingPrice = Number(order.shippingPrice ?? order.shipping ?? 0);
    const totalPrice = Number(order.totalPrice ?? order.total ?? 0);
    const fmt = (n) => `PKR ${Number(n || 0).toLocaleString('en-PK')}`;

    const itemsRows = (order.orderItems || order.items || []).map((item) => {
      const qty = Number(item.quantity || 1);
      const price = Number(item.price || 0);
      const lineTotal = price * qty;
      const variant = item.variant ? `<div style="color:#6b7280;font-size:12px;margin-top:4px;">Variant: ${item.variant}</div>` : '';
      return `
        <tr>
          <td style="padding:14px 12px;border-bottom:1px solid #ece7da;color:#1f2937;font-size:14px;line-height:1.5;">
            <div style="font-weight:600;">${item.name || 'Product'}</div>
            ${variant}
          </td>
          <td style="padding:14px 12px;border-bottom:1px solid #ece7da;text-align:center;color:#374151;font-size:14px;">${qty}</td>
          <td style="padding:14px 12px;border-bottom:1px solid #ece7da;text-align:right;color:#374151;font-size:14px;">${fmt(price)}</td>
          <td style="padding:14px 12px;border-bottom:1px solid #ece7da;text-align:right;color:#111827;font-size:14px;font-weight:600;">${fmt(lineTotal)}</td>
        </tr>`;
    }).join('');

    const discountRow = discountPrice > 0 ? `
      <tr>
        <td style="padding:8px 0;color:#166534;font-size:14px;">Discount (10% off)</td>
        <td style="padding:8px 0;text-align:right;color:#166534;font-size:14px;font-weight:600;">- ${fmt(discountPrice)}</td>
      </tr>` : '';

    const giftNote = String(order.giftMessage || '').trim();
    const orderNote = String(order.notes || '').trim();

    const emailHtml = `
      <div style="margin:0;padding:24px;background:#f6f1e8;font-family:Arial,'Segoe UI',sans-serif;color:#111827;">
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:680px;margin:0 auto;background:#ffffff;border:1px solid #eadfcb;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="background:linear-gradient(135deg,#d4af37 0%,#f3e3bf 100%);padding:36px 28px;text-align:center;">
              <div style="font-family:Georgia,'Times New Roman',serif;font-size:34px;font-weight:700;color:#111827;letter-spacing:0.5px;">Veil &amp; Vogue</div>
              <div style="margin-top:8px;font-size:12px;letter-spacing:2px;color:#3f3f3f;text-transform:uppercase;">Where Modesty Meets Elegance</div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-left:5px solid #10b981;padding:16px 18px;border-radius:10px;">
                <div style="font-size:22px;font-weight:700;color:#065f46;margin-bottom:6px;">Order Confirmed</div>
                <div style="font-size:14px;color:#065f46;line-height:1.6;">Thank you for shopping with us, <strong>${user?.name || order.shippingAddress?.fullName || 'Valued Customer'}</strong>. Your order has been received.</div>
              </div>

              <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin-top:22px;border-collapse:separate;border-spacing:10px 0;margin-left:-10px;margin-right:-10px;">
                <tr>
                  <td style="width:50%;background:#faf8f3;border:1px solid #efe5d2;border-radius:10px;padding:14px;vertical-align:top;">
                    <div style="font-size:11px;color:#6b7280;text-transform:uppercase;letter-spacing:0.6px;">Order Number</div>
                    <div style="font-size:18px;font-weight:700;color:#111827;margin-top:6px;">${order.orderNumber || 'N/A'}</div>
                  </td>
                  <td style="width:50%;background:#faf8f3;border:1px solid #efe5d2;border-radius:10px;padding:14px;vertical-align:top;">
                    <div style="font-size:11px;color:#6b7280;text-transform:uppercase;letter-spacing:0.6px;">Order Date</div>
                    <div style="font-size:15px;font-weight:700;color:#111827;margin-top:6px;">${new Date(order.createdAt || Date.now()).toLocaleDateString('en-PK', { day: '2-digit', month: 'long', year: 'numeric' })}</div>
                  </td>
                </tr>
                <tr><td colspan="2" style="height:10px;"></td></tr>
                <tr>
                  <td style="width:50%;background:#faf8f3;border:1px solid #efe5d2;border-radius:10px;padding:14px;vertical-align:top;">
                    <div style="font-size:11px;color:#6b7280;text-transform:uppercase;letter-spacing:0.6px;">Payment Method</div>
                    <div style="font-size:15px;font-weight:700;color:#111827;margin-top:6px;">${paymentDisplay}</div>
                  </td>
                  <td style="width:50%;background:#faf8f3;border:1px solid #efe5d2;border-radius:10px;padding:14px;vertical-align:top;">
                    <div style="font-size:11px;color:#6b7280;text-transform:uppercase;letter-spacing:0.6px;">Status</div>
                    <div style="font-size:15px;font-weight:700;color:${statusColor};margin-top:6px;">${order.orderStatus || 'PENDING'}</div>
                  </td>
                </tr>
              </table>

              <div style="margin-top:28px;font-size:18px;font-weight:700;color:#111827;border-bottom:2px solid #d4af37;padding-bottom:10px;">Order Receipt</div>
              <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;margin-top:10px;">
                <thead>
                  <tr style="background:#faf8f3;">
                    <th align="left" style="padding:12px;color:#374151;font-size:12px;text-transform:uppercase;letter-spacing:0.5px;border-bottom:1px solid #ece7da;">Item</th>
                    <th align="center" style="padding:12px;color:#374151;font-size:12px;text-transform:uppercase;letter-spacing:0.5px;border-bottom:1px solid #ece7da;">Qty</th>
                    <th align="right" style="padding:12px;color:#374151;font-size:12px;text-transform:uppercase;letter-spacing:0.5px;border-bottom:1px solid #ece7da;">Price</th>
                    <th align="right" style="padding:12px;color:#374151;font-size:12px;text-transform:uppercase;letter-spacing:0.5px;border-bottom:1px solid #ece7da;">Total</th>
                  </tr>
                </thead>
                <tbody>${itemsRows}</tbody>
              </table>

              <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin-top:18px;background:#fffaf0;border:1px solid #ecdcae;border-radius:12px;">
                <tr>
                  <td style="padding:18px;">
                    <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
                      <tr>
                        <td style="padding:8px 0;color:#78350f;font-size:14px;">Subtotal</td>
                        <td style="padding:8px 0;text-align:right;color:#78350f;font-size:14px;font-weight:600;">${fmt(itemsPrice)}</td>
                      </tr>
                      ${discountRow}
                      <tr>
                        <td style="padding:8px 0;color:#78350f;font-size:14px;">Shipping</td>
                        <td style="padding:8px 0;text-align:right;color:#78350f;font-size:14px;font-weight:600;">${shippingPrice === 0 ? 'FREE' : fmt(shippingPrice)}</td>
                      </tr>
                      <tr>
                        <td style="padding:14px 0 0 0;border-top:2px solid #d4af37;color:#78350f;font-size:16px;font-weight:700;">Total Paid / Payable</td>
                        <td style="padding:14px 0 0 0;border-top:2px solid #d4af37;text-align:right;color:#78350f;font-size:20px;font-weight:700;">${fmt(totalPrice)}</td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <div style="margin-top:28px;font-size:18px;font-weight:700;color:#111827;border-bottom:2px solid #d4af37;padding-bottom:10px;">Shipping Address</div>
              <div style="margin-top:12px;background:#faf8f3;border:1px solid #efe5d2;border-radius:10px;padding:16px;font-size:14px;line-height:1.7;color:#374151;">
                <div style="font-weight:700;color:#111827;">${order.shippingAddress?.fullName || 'N/A'}</div>
                <div>${[order.shippingAddress?.street, order.shippingAddress?.city, order.shippingAddress?.state, order.shippingAddress?.zip].filter(Boolean).join(', ')}</div>
                <div>${order.shippingAddress?.country || 'Pakistan'}</div>
                <div>${order.shippingAddress?.phone || ''}</div>
                ${order.shippingAddress?.email ? `<div>${order.shippingAddress.email}</div>` : ''}
              </div>

              ${giftNote ? `<div style="margin-top:16px;background:#fff7ed;border:1px solid #fed7aa;border-radius:10px;padding:14px;font-size:14px;color:#9a3412;"><strong>Gift Note:</strong> ${giftNote}</div>` : ''}
              ${orderNote ? `<div style="margin-top:12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:14px;font-size:14px;color:#334155;"><strong>Order Note:</strong> ${orderNote}</div>` : ''}

              ${['BANK_TRANSFER', 'JAZZCASH', 'EASYPAISA', 'NAYAPAY'].includes(order.paymentMethod) ? `
                <div style="margin-top:20px;background:#eff6ff;border:1px solid #bfdbfe;border-left:5px solid #3b82f6;padding:16px;border-radius:10px;">
                  <div style="font-weight:700;color:#1e40af;margin-bottom:6px;">Payment Receipt Required</div>
                  <div style="font-size:14px;color:#1e40af;line-height:1.6;">Please upload/send your payment receipt with Order Number <strong>${order.orderNumber}</strong> so we can verify your payment.</div>
                </div>
              ` : ''}

              <div style="text-align:center;margin-top:28px;">
                <a href="${trackLink}" style="display:inline-block;background:#d4af37;color:#ffffff;text-decoration:none;padding:13px 28px;border-radius:999px;font-weight:700;font-size:14px;">${isGuest ? 'Track Your Order' : 'View Your Orders'}</a>
              </div>
              <p style="margin:18px 0 0 0;text-align:center;font-size:13px;color:#6b7280;line-height:1.7;">Need help? Reply to this email or contact us at veilandvogue5320@gmail.com.</p>
            </td>
          </tr>
          <tr>
            <td style="background:#faf8f3;padding:22px 28px;text-align:center;border-top:1px solid #ece7da;">
              <div style="font-size:13px;font-weight:700;color:#374151;">Veil &amp; Vogue</div>
              <div style="font-size:12px;color:#6b7280;margin-top:6px;line-height:1.7;">veilandvogue5320@gmail.com | +92 314 4129295<br/>Faisalabad, Pakistan</div>
              <div style="font-size:11px;color:#9ca3af;margin-top:10px;">&copy; ${new Date().getFullYear()} Veil &amp; Vogue. All rights reserved.</div>
            </td>
          </tr>
        </table>
      </div>
    `;

    await sendEmail({
      email: user.email,
      subject: `Order Receipt - ${order.orderNumber} | Veil & Vogue`,
      html: emailHtml
    });

    console.log(`Order confirmation email sent to ${user.email}`);
    return true;
  } catch (error) {
    console.error('Error sending order confirmation email:', error);
    console.error('Error stack:', error.stack);
    return false;
  }
};

export const sendReceiptStatusEmail = async (order, user, { verified, adminNotes = '' } = {}) => {
  try {
    if (!user?.email) return false;
    const frontendBase = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
    const trackLink = order.isGuest
      ? `${frontendBase}/track-order?order=${encodeURIComponent(order.orderNumber || '')}`
      : `${frontendBase}/profile`;
    const statusLabel = verified ? 'Verified' : 'Rejected';
    const statusColor = verified ? '#059669' : '#dc2626';
    const statusBg = verified ? '#ecfdf5' : '#fef2f2';
    const statusBorder = verified ? '#a7f3d0' : '#fecaca';
    const message = verified
      ? `Your payment receipt for order <strong>${order.orderNumber}</strong> has been verified. Your order is now being processed.`
      : `Your payment receipt for order <strong>${order.orderNumber}</strong> was rejected.${adminNotes ? ` Reason: <strong>${String(adminNotes).slice(0, 300)}</strong>.` : ''} Please upload a valid receipt or contact support.`;

    const html = `
      <div style="margin:0;padding:24px;background:#f6f1e8;font-family:Arial,'Segoe UI',sans-serif;color:#111827;">
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:640px;margin:0 auto;background:#fff;border:1px solid #eadfcb;border-radius:16px;overflow:hidden;">
          <tr><td style="background:linear-gradient(135deg,#d4af37,#f3e3bf);padding:30px 24px;text-align:center;">
            <div style="font-family:Georgia,'Times New Roman',serif;font-size:30px;font-weight:700;color:#111827;">Veil &amp; Vogue</div>
            <div style="font-size:12px;letter-spacing:2px;color:#3f3f3f;margin-top:6px;text-transform:uppercase;">Payment Receipt Update</div>
          </td></tr>
          <tr><td style="padding:28px;">
            <div style="background:${statusBg};border:1px solid ${statusBorder};border-left:5px solid ${statusColor};padding:16px 18px;border-radius:10px;">
              <div style="font-size:20px;font-weight:700;color:${statusColor};margin-bottom:8px;">Receipt ${statusLabel}</div>
              <div style="font-size:14px;color:#374151;line-height:1.7;">${message}</div>
            </div>
            <div style="margin-top:20px;background:#faf8f3;border:1px solid #efe5d2;border-radius:10px;padding:14px;font-size:14px;color:#374151;">
              <div><strong>Order:</strong> ${order.orderNumber || 'N/A'}</div>
              <div style="margin-top:6px;"><strong>Status:</strong> ${order.orderStatus || 'N/A'}</div>
              <div style="margin-top:6px;"><strong>Payment:</strong> ${order.paymentStatus || 'N/A'}</div>
            </div>
            <div style="text-align:center;margin-top:24px;">
              <a href="${trackLink}" style="display:inline-block;background:#d4af37;color:#fff;text-decoration:none;padding:12px 24px;border-radius:999px;font-weight:700;font-size:14px;">${order.isGuest ? 'Track Order' : 'View Your Orders'}</a>
            </div>
          </td></tr>
        </table>
      </div>`;
    await sendEmail({ email: user.email, subject: `Payment Receipt ${statusLabel} - ${order.orderNumber} | Veil & Vogue`, html });
    return true;
  } catch (error) {
    console.error('Receipt status email error:', error?.message || error);
    return false;
  }
};

export const sendAdminOrderAlertEmail = async (order) => {
  try {
    const adminEmail = process.env.ADMIN_ALERT_EMAIL || process.env.EMAIL_USER;
    if (!adminEmail) return false;
    const frontendBase = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
    const adminLink = `${frontendBase}/admin/orders`;
    const total = Number(order.totalPrice ?? order.total ?? 0).toLocaleString('en-PK');
    const customer = order.shippingAddress?.fullName || order.guestInfo?.name || 'Customer';
    const html = `
      <div style="margin:0;padding:24px;background:#f6f1e8;font-family:Arial,'Segoe UI',sans-serif;color:#111827;">
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:640px;margin:0 auto;background:#fff;border:1px solid #eadfcb;border-radius:16px;overflow:hidden;">
          <tr><td style="background:#111827;padding:28px 24px;text-align:center;">
            <div style="font-family:Georgia,'Times New Roman',serif;font-size:28px;font-weight:700;color:#d4af37;">Veil &amp; Vogue Admin</div>
            <div style="font-size:12px;letter-spacing:1.5px;color:#e5e7eb;margin-top:6px;text-transform:uppercase;">New Order Alert</div>
          </td></tr>
          <tr><td style="padding:28px;">
            <div style="background:#fffbeb;border:1px solid #fde68a;border-left:5px solid #d4af37;padding:16px 18px;border-radius:10px;font-size:14px;color:#374151;line-height:1.7;">
              A new order has been placed.<br/>
              <strong>Order:</strong> ${order.orderNumber || 'N/A'}<br/>
              <strong>Customer:</strong> ${customer}<br/>
              <strong>Total:</strong> PKR ${total}<br/>
              <strong>Payment:</strong> ${order.paymentMethod || 'N/A'}
            </div>
            <div style="text-align:center;margin-top:24px;">
              <a href="${adminLink}" style="display:inline-block;background:#d4af37;color:#fff;text-decoration:none;padding:12px 24px;border-radius:999px;font-weight:700;font-size:14px;">Open Admin Orders</a>
            </div>
          </td></tr>
        </table>
      </div>`;
    await sendEmail({ email: adminEmail, subject: `New Order ${order.orderNumber || ''} | Veil & Vogue`, html });
    return true;
  } catch (error) {
    console.error('Admin order alert email error:', error?.message || error);
    return false;
  }
};
