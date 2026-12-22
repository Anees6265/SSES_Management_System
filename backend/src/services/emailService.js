const nodemailer = require('nodemailer');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

const escapeEmailHtml = (str = '') =>
    String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

// Function to get appropriate client URL based on environment
function getClientBaseUrl(origin = null) {
    // Priority 1: If request comes from a browser, dynamically use that exact origin
    // (e.g. http://localhost:5173 when testing locally, https://iteg.ssism.org on production)
    if (origin && typeof origin === 'string' && origin.startsWith('http')) {
        return origin.replace(/\/+$/, '');
    }

    // Priority 2: Custom domain if explicitly set in .env
    if (process.env.CUSTOM_DOMAIN) {
        return process.env.CUSTOM_DOMAIN.replace(/\/+$/, '');
    }

    const rawUrls = process.env.CLIENT_BASE_URL || 'http://localhost:5173';
    const urls = rawUrls.split(',').map(url => url.trim()).filter(Boolean);

    // Priority 3: On production, prioritize official domain (ssism.org)
    const officialDomain = urls.find(url => url.includes('ssism.org'));
    if (officialDomain && process.env.NODE_ENV === 'production') {
        return officialDomain.replace(/\/reset-password\/?$/, '').replace(/\/+$/, '');
    }

    // Priority 4: Development environment (localhost)
    if (process.env.NODE_ENV === 'development') {
        const localhostUrl = urls.find(url => url.includes('localhost'));
        if (localhostUrl) {
            return localhostUrl.replace(/\/reset-password\/?$/, '').replace(/\/+$/, '');
        }
    }

    // Priority 5: Fallback to first URL or localhost
    const fallback = urls[0] || 'http://localhost:5173';
    return fallback.replace(/\/reset-password\/?$/, '').replace(/\/+$/, '');
}

function getStudentPortalBaseUrl(origin = null) {
    if (
        origin &&
        typeof origin === 'string' &&
        origin.startsWith('http') &&
        (origin.includes('sp-central') || origin.includes('localhost'))
    ) {
        return origin.replace(/\/+$/, '');
    }

    if (process.env.STUDENT_PORTAL_URL) {
        return process.env.STUDENT_PORTAL_URL.trim().replace(/\/+$/, '');
    }

    const rawUrls = process.env.CLIENT_BASE_URL || '';
    const urls = rawUrls.split(',').map((url) => url.trim()).filter(Boolean);
    const spCentralUrl = urls.find((url) => url.includes('sp-central'));
    if (spCentralUrl) {
        return spCentralUrl.replace(/\/reset-password\/?$/, '').replace(/\/+$/, '');
    }

    if (process.env.NODE_ENV === 'development') {
        const localhostUrl = urls.find((url) => url.includes('localhost'));
        if (localhostUrl) {
            return localhostUrl.replace(/\/reset-password\/?$/, '').replace(/\/+$/, '');
        }
        return 'http://localhost:5173';
    }

    return 'https://sp-central.ssism.org';
}

function generateOTP() {
    return crypto.randomInt(100000, 1000000).toString();
}

async function sendNewUserVerificationOtp(email, otp, recipientName = '', requestedByName = 'Administrator') {
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
        throw new Error('Email service is not configured on the server.');
    }

    const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
            user: process.env.EMAIL_USER,
            pass: (process.env.EMAIL_PASS || '').replace(/\s+/g, ''),
        },
    });

    const logoRelative = process.env.EMAIL_LOGO_PATH || 'assets/Ssism_Logo.png';
    const logoPath = path.join(__dirname, '..', logoRelative);
    const hasLogo = fs.existsSync(logoPath);
    const safeName = escapeEmailHtml(recipientName || 'User');
    const safeAdmin = escapeEmailHtml(requestedByName || 'Administrator');

    const mailOptions = {
        from: `"ITEG Management System" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: '🔐 Account Creation OTP Verification - SSISM',
        html: `
            <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 460px; margin: auto; padding: 30px; border-radius: 12px; background: #ffffff; border: 0.5px solid rgb(184, 182, 182); box-shadow: 0 0 10px rgba(0,0,0,0.05);">
                <div style="text-align: center;">
                    ${hasLogo ? '<img src="cid:ssismLogo" alt="SSISM Logo" width="80" style="margin-bottom: 10px;" />' : ''}
                    <h2 style="color: #f57c00; margin: 10px 0 5px;">SSISM - Account Verification</h2>
                    <p style="color: #666; font-size: 14px;">Email OTP required to activate your new account</p>
                </div>
                <hr style="border: none; border-top: 1px solid #f2a365; margin: 20px 0;" />
                <p>Hello <strong>${safeName}</strong>,</p>
                <p><strong>${safeAdmin}</strong> has initiated creating a new account for this email address on the <strong>SSES / ITEG Management System</strong>.</p>
                <p>Your account will <strong>only be created after this OTP is verified</strong>.</p>
                <div style="background: #fff7ed; padding: 14px; border-radius: 8px; text-align: center; margin: 16px 0; border: 0.5px solid rgb(184, 182, 182);">
                    <p style="font-size: 15px; margin-bottom: 8px; color: #555;">Verification OTP:</p>
                    <div style="font-size: 24px; font-weight: bold; color: #e65100; letter-spacing: 5px;">${escapeEmailHtml(otp)}</div>
                    <p style="font-size: 12px; color: #999; font-weight: bold; margin-top: 8px;">(Valid for 10 minutes)</p>
                </div>
                <p style="color: #444; font-size: 13px;">⚠️ Only share this OTP with your authorized SSISM administrator if you expect this account. If you did not expect this, ignore this email — no account has been created.</p>
                <br />
                <p style="color: #555;">Regards,<br /><strong style="color: #e65100;">Team ITEG | SSISM</strong></p>
            </div>
        `,
        ...(hasLogo ? {
            attachments: [{ filename: 'logo.png', path: logoPath, cid: 'ssismLogo' }],
        } : {}),
    };

    const info = await transporter.sendMail(mailOptions);
    if (Array.isArray(info?.rejected) && info.rejected.length > 0) {
        throw new Error('Email address was rejected by the mail server.');
    }
    return info;
}

async function sendEmailOtp(email, otp) {
    const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: { 
            user: process.env.EMAIL_USER,
            pass: (process.env.EMAIL_PASS || '').replace(/\s+/g, ''),
        }
    });

    const logoRelative = process.env.EMAIL_LOGO_PATH || 'assets/Ssism_Logo.png';
    const logoPath = path.join(__dirname, '..', logoRelative);
    const hasLogo = fs.existsSync(logoPath);

    const mailOptions = {
        from: `"ITEG Management System" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: '🔐 Your OTP for Email Verification - SSISM',
        html: `
            <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 400px; margin: auto; padding: 30px; border-radius: 12px; background: #ffffff; border: 0.5px solid rgb(184, 182, 182); box-shadow: 0 0 10px rgba(0,0,0,0.05);">
                
                <div style="text-align: center;">
                    ${hasLogo ? '<img src="cid:ssismLogo" alt="SSISM Logo" width="80" style="margin-bottom: 10px;" />' : ''}
                    <h2 style="color: #f57c00; margin: 10px 0 5px;">SSISM - ITEG Management System</h2>
                    <p style="color: #666; font-size: 14px;">Secure One-Time Password (OTP) for verification</p>
                </div>

                <hr style="border: none; border-top: 1px solid #f2a365; margin: 20px 0;" />

                <p>Hello,</p>
                <p>You have requested to verify your email address for accessing <strong>ITEG Management System</strong>.</p>

                <div style="background: #fff7ed; padding: 14px; border-radius: 8px; text-align: center; margin: 14px 0; border: 0.5px solid rgb(184, 182, 182);">
                    <p style="font-size: 16px; margin-bottom: 10px; color: #555;">Your OTP is:</p>
                    <div style="font-size: 20px; font-weight: bold; color: #e65100; letter-spacing: 4px;">${otp}</div>
                    <p style="font-size: 12px; color: #999; font-weight: bold;">(Valid for 5 minutes)</p>
                </div>

                <p style="color: #444;">⚠️ <strong>Please do not share this OTP with anyone.</strong> If you did not request this OTP, you can ignore this message or contact our support.</p>

                <br />
                <p style="color: #555;">Regards,</p>
                <p style="font-weight: bold; color: #e65100; font-size: 16px;">Team ITEG | SSISM </p>
                <p style="font-size: 13px; color: #999; color: #e65100;">ssism.org | support@santsingaji.org</p>
            </div>
        `,
        attachments: hasLogo ? [{
            path: logoPath,
            cid: 'ssismLogo'
        }] : [],
        text: `Your OTP is: ${otp} (Valid for 5 minutes)`
    };

    await transporter.sendMail(mailOptions);
}

async function sendResetLinkEmail(email, token, origin = null) {
    const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
            user: process.env.EMAIL_USER,
            pass: (process.env.EMAIL_PASS || '').replace(/\s+/g, '')
        }
    });

    const logoRelative = process.env.EMAIL_LOGO_PATH || 'assets/Ssism_Logo.png';
    const logoPath = path.join(__dirname, '..', logoRelative);
    const hasLogo = fs.existsSync(logoPath);

    const clientBase = getClientBaseUrl(origin);
    const resetLink = `${clientBase}/reset-password/${token}`;
    
    console.log(`🔗 Password reset link generated for ${email}: ${resetLink}`);

    const mailOptions = {
        from: `"ITEG Management System" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: '🔐 Reset Your Password - SSISM ITEG System',
        html: `
            <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 400px; margin: auto; padding: 30px; border-radius: 12px; background: #ffffff; border: 0.5px solid rgb(184, 182, 182); box-shadow: 0 0 10px rgba(0,0,0,0.05);">
                
                <div style="text-align: center;">
                    ${hasLogo ? '<img src="cid:ssismLogo" alt="SSISM Logo" width="80" style="margin-bottom: 10px;" />' : ''}
                    <h2 style="color: #f57c00; margin: 10px 0 5px;">SSISM - ITEG Management System</h2>
                    <p style="color: #666; font-size: 14px;">Reset your password securely</p>
                </div>

                <hr style="border: none; border-top: 1px solid #f2a365; margin: 20px 0;" />

                <p>Hello,</p>
                <p>You have requested to reset your password for accessing <strong>ITEG Management System</strong>.</p>

                <div style="background: #fff7ed; padding: 14px; border-radius: 8px; text-align: center; margin: 19px 0; border: 0.5px solid rgb(184, 182, 182);">
                    <p style="font-size: 16px; color: #555;">Click the button below to reset your password:</p>
                    <a href="${resetLink}" target="_blank" style="display: inline-block; background-color: #f57c00; color: #fff; padding: 10px 20px; border-radius: 5px; text-decoration: none; font-weight: bold; margin-top: 10px;">Reset Password</a>
                    <p style="font-size: 12px; color: #999; margin-top: 10px;">(This link is valid for 15 minutes)</p>
                </div>

                <p style="color: #444; font-size: 12px; word-break: break-all;">Or copy and paste this link in your browser:<br/><a href="${resetLink}" style="color: #f57c00;">${resetLink}</a></p>

                <p style="color: #444; margin-top: 12px;">⚠️ <strong>If you did not request this reset, you can ignore this email.</strong></p>

                <br />
                <p style="color: #555;">Regards,</p>
                <p style="font-weight: bold; color: #e65100;">Team SSISM | ITEG Management</p>
                <p style="font-size: 12px; color: #999;">ssism.org | support@santsingaji.org</p>
            </div>
        `,
        attachments: hasLogo ? [{
            path: logoPath,
            cid: 'ssismLogo'
        }] : [],
        text: `Reset your password here: ${resetLink} (valid for 15 minutes)`
    };

    try {
        await transporter.sendMail(mailOptions);
        console.log(`✅ Reset email successfully sent to ${email}`);
        return { success: true, resetLink, emailSent: true };
    } catch (mailError) {
        console.warn(`⚠️ Nodemailer SMTP failed to deliver to ${email}:`, mailError.message);
        console.log(`🔗 Fallback Reset Link: ${resetLink}`);
        return { success: true, resetLink, emailSent: false, error: mailError.message };
    }
}

const escapeHtml = (str = '') =>
    String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

const createMailTransporter = () => {
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
        return null;
    }
    return nodemailer.createTransport({
        service: 'gmail',
        auth: {
            user: process.env.EMAIL_USER,
            pass: (process.env.EMAIL_PASS || '').replace(/\s+/g, ''),
        },
    });
};

const getLogoAttachment = () => {
    const logoRelative = process.env.EMAIL_LOGO_PATH || 'assets/Ssism_Logo.png';
    const logoPath = path.join(__dirname, '..', logoRelative);
    const hasLogo = fs.existsSync(logoPath);
    return {
        hasLogo,
        attachments: hasLogo ? [{ path: logoPath, cid: 'ssismLogo' }] : [],
    };
};

const SEVERITY_COLORS = {
    critical: { bg: '#fef2f2', text: '#b91c1c', border: '#fecaca' },
    high: { bg: '#fff7ed', text: '#c2410c', border: '#fed7aa' },
    medium: { bg: '#fefce8', text: '#a16207', border: '#fef08a' },
    low: { bg: '#ecfdf5', text: '#047857', border: '#a7f3d0' },
};

async function sendSupportTicketEmail({ ticket, recipients = [], origin = null }) {
    const recipientEmails = (recipients || [])
        .map((r) => (typeof r === 'string' ? r : r?.email))
        .filter(Boolean);

    if (recipientEmails.length === 0) {
        return { attempted: false, sent: false, recipients: [], error: 'No recipient emails configured' };
    }

    const transporter = createMailTransporter();
    if (!transporter) {
        return {
            attempted: false,
            sent: false,
            recipients: recipientEmails,
            error: 'Email SMTP credentials not configured on server',
        };
    }

    const { hasLogo, attachments } = getLogoAttachment();
    const portalUrl = `${getClientBaseUrl(origin)}/support`;
    const sevKey = String(ticket?.severity || 'medium').toLowerCase();
    const sevStyle = SEVERITY_COLORS[sevKey] || SEVERITY_COLORS.medium;
    const isDirect = ticket?.source === 'direct_mail';
    const reporter = ticket?.reportedBy || {};
    const env = ticket?.environmentInfo || {};
    const screenshots = Array.isArray(ticket?.screenshots) ? ticket.screenshots : [];

    const screenshotHtml = screenshots.length > 0
        ? `
          <div style="margin-top: 16px; padding: 12px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px;">
            <p style="margin: 0 0 8px; font-size: 12px; font-weight: bold; color: #334155;">Attached Screenshots (${screenshots.length}):</p>
            ${screenshots
                .map((s, idx) => s?.url && s.url.startsWith('http')
                    ? `<div style="margin-bottom: 6px;"><a href="${escapeHtml(s.url)}" target="_blank" style="color: #ea580c; font-size: 12px; font-weight: bold;">View Screenshot #${idx + 1}</a></div>`
                    : `<div style="font-size: 11px; color: #64748b;">Screenshot #${idx + 1} attached in Portal Ticket</div>`
                )
                .join('')}
          </div>
        `
        : '';

    const mailOptions = {
        from: `"SSISM Portal Support Desk" <${process.env.EMAIL_USER}>`,
        to: recipientEmails.join(', '),
        ...(reporter.email ? { replyTo: `"${reporter.name || 'Portal User'}" <${reporter.email}>` } : {}),
        subject: `[${ticket.ticketCode}] [${sevKey.toUpperCase()}] ${isDirect ? 'Direct Developer Mail' : 'Bug / Support'}: ${ticket.subject}`,
        html: `
            <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: auto; padding: 24px; border-radius: 14px; background: #ffffff; border: 1px solid #e2e8f0;">
                <div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 2px solid #fb923c; padding-bottom: 14px; margin-bottom: 18px;">
                    <div>
                        ${hasLogo ? '<img src="cid:ssismLogo" alt="SSISM Logo" width="54" style="vertical-align: middle; margin-bottom: 6px;" />' : ''}
                        <h2 style="color: #ea580c; margin: 0; font-size: 18px;">SSES / ITEG Support &amp; Help Desk</h2>
                        <p style="color: #64748b; margin: 4px 0 0; font-size: 12px;">Ticket Reference: <strong>${escapeHtml(ticket.ticketCode)}</strong></p>
                    </div>
                </div>

                <div style="margin-bottom: 16px;">
                    <span style="display: inline-block; padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: bold; text-transform: uppercase; background: ${sevStyle.bg}; color: ${sevStyle.text}; border: 1px solid ${sevStyle.border};">
                        ${escapeHtml(sevKey)} Severity
                    </span>
                    <span style="display: inline-block; margin-left: 6px; padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: bold; background: #f1f5f9; color: #334155;">
                        ${escapeHtml(ticket.module || 'General')}
                    </span>
                </div>

                <h3 style="margin: 0 0 10px; color: #0f172a; font-size: 16px;">${escapeHtml(ticket.subject)}</h3>

                <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px; margin-bottom: 16px; white-space: pre-wrap; color: #1e293b; font-size: 13px; line-height: 1.6;">${escapeHtml(ticket.description)}</div>

                <table style="width: 100%; border-collapse: collapse; font-size: 12px; color: #334155; margin-bottom: 14px;">
                    <tr>
                        <td style="padding: 6px 8px; border-bottom: 1px solid #f1f5f9; color: #64748b; width: 32%;">Reported By</td>
                        <td style="padding: 6px 8px; border-bottom: 1px solid #f1f5f9; font-weight: bold;">${escapeHtml(reporter.name || 'User')} (${escapeHtml((reporter.role || '').toUpperCase())})</td>
                    </tr>
                    <tr>
                        <td style="padding: 6px 8px; border-bottom: 1px solid #f1f5f9; color: #64748b;">Email / Mobile</td>
                        <td style="padding: 6px 8px; border-bottom: 1px solid #f1f5f9;">${escapeHtml(reporter.email || '—')}${reporter.mobileNo ? ` · ${escapeHtml(reporter.mobileNo)}` : ''}</td>
                    </tr>
                    <tr>
                        <td style="padding: 6px 8px; border-bottom: 1px solid #f1f5f9; color: #64748b;">Department</td>
                        <td style="padding: 6px 8px; border-bottom: 1px solid #f1f5f9;">${escapeHtml(reporter.department || '—')}</td>
                    </tr>
                    ${ticket.pageUrl ? `<tr><td style="padding: 6px 8px; border-bottom: 1px solid #f1f5f9; color: #64748b;">Affected Page</td><td style="padding: 6px 8px; border-bottom: 1px solid #f1f5f9;">${escapeHtml(ticket.pageUrl)}</td></tr>` : ''}
                    ${env.browser || env.platform ? `<tr><td style="padding: 6px 8px; border-bottom: 1px solid #f1f5f9; color: #64748b;">System Info</td><td style="padding: 6px 8px; border-bottom: 1px solid #f1f5f9;">${escapeHtml(env.browser || '')} · ${escapeHtml(env.platform || '')} ${env.screenResolution ? `(${escapeHtml(env.screenResolution)})` : ''}</td></tr>` : ''}
                </table>

                ${screenshotHtml}

                <div style="text-align: center; margin-top: 22px;">
                    <a href="${portalUrl}" target="_blank" style="display: inline-block; background: #ea580c; color: #ffffff; padding: 11px 22px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 13px;">
                        Open Support &amp; Help Desk
                    </a>
                </div>
            </div>
        `,
        attachments,
        text: `[${ticket.ticketCode}] ${ticket.subject}\n\n${ticket.description}\n\nReported By: ${reporter.name} (${reporter.email}, ${reporter.role})\nView in portal: ${portalUrl}`,
    };

    try {
        await transporter.sendMail(mailOptions);
        return { attempted: true, sent: true, recipients: recipientEmails, error: '', sentAt: new Date() };
    } catch (mailError) {
        console.warn('⚠️ Support ticket email delivery warning:', mailError.message);
        return { attempted: true, sent: false, recipients: recipientEmails, error: mailError.message };
    }
}

async function sendSupportStatusUpdateEmail({ ticket, updatedBy = {}, comment = '', origin = null }) {
    const reporterEmail = ticket?.reportedBy?.email;
    if (!reporterEmail) return { attempted: false, sent: false };

    const transporter = createMailTransporter();
    if (!transporter) return { attempted: false, sent: false };

    const { hasLogo, attachments } = getLogoAttachment();
    const portalUrl = `${getClientBaseUrl(origin)}/support`;
    const statusLabel = String(ticket?.status || 'open').replace(/_/g, ' ').toUpperCase();

    const mailOptions = {
        from: `"SSISM Portal Support Desk" <${process.env.EMAIL_USER}>`,
        to: reporterEmail,
        subject: `[${ticket.ticketCode}] Status Updated to ${statusLabel} — ${ticket.subject}`,
        html: `
            <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 560px; margin: auto; padding: 24px; border-radius: 14px; background: #ffffff; border: 1px solid #e2e8f0;">
                <div style="border-bottom: 2px solid #fb923c; padding-bottom: 12px; margin-bottom: 16px;">
                    ${hasLogo ? '<img src="cid:ssismLogo" alt="SSISM Logo" width="50" style="margin-bottom: 6px;" />' : ''}
                    <h2 style="color: #ea580c; margin: 0; font-size: 17px;">Support Ticket Update</h2>
                    <p style="color: #64748b; margin: 4px 0 0; font-size: 12px;">Ticket: <strong>${escapeHtml(ticket.ticketCode)}</strong></p>
                </div>

                <p style="font-size: 13px; color: #334155;">Hello <strong>${escapeHtml(ticket.reportedBy?.name || 'User')}</strong>,</p>
                <p style="font-size: 13px; color: #334155;">Your support ticket <strong>"${escapeHtml(ticket.subject)}"</strong> has been updated by <strong>${escapeHtml(updatedBy?.name || 'Support Team')}</strong>.</p>

                <div style="background: #fff7ed; border: 1px solid #fed7aa; padding: 12px 14px; border-radius: 10px; margin: 14px 0;">
                    <p style="margin: 0; font-size: 12px; color: #9a3412;">Current Status: <strong>${escapeHtml(statusLabel)}</strong></p>
                    ${(ticket.developerNote || comment) ? `<p style="margin: 8px 0 0; font-size: 13px; color: #1e293b; white-space: pre-wrap;"><strong>Note:</strong> ${escapeHtml(comment || ticket.developerNote)}</p>` : ''}
                </div>

                <div style="text-align: center; margin-top: 20px;">
                    <a href="${portalUrl}" target="_blank" style="display: inline-block; background: #ea580c; color: #ffffff; padding: 10px 20px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 13px;">
                        Track Ticket in Portal
                    </a>
                </div>
            </div>
        `,
        attachments,
        text: `Ticket ${ticket.ticketCode} (${ticket.subject}) status updated to ${statusLabel}. Note: ${comment || ticket.developerNote || '—'}`,
    };

    try {
        await transporter.sendMail(mailOptions);
        return { attempted: true, sent: true };
    } catch (err) {
        console.warn('⚠️ Support status update email warning:', err.message);
        return { attempted: true, sent: false, error: err.message };
    }
}

async function sendFeedbackReminderEmail({
    to,
    studentName = 'Student',
    slotTitle = 'Lecture Slot',
    lectureTime = '',
    feedbackEndLabel = '11:59 PM',
    departmentName = '',
    reminderType = 'slot_pre_end',
    pendingSlotTitles = [],
    origin = null,
    transporter = null,
}) {
    const recipient = String(to || '').trim();
    if (!recipient) {
        return { attempted: false, sent: false, error: 'Recipient email is required' };
    }

    const mailTransporter = transporter || createMailTransporter();
    if (!mailTransporter) {
        return { attempted: false, sent: false, error: 'Email SMTP credentials not configured on server' };
    }

    const { hasLogo, attachments } = getLogoAttachment();
    const feedbackUrl = `${getStudentPortalBaseUrl(origin)}/student-portal/feedback`;
    const safeName = escapeHtml(studentName || 'Student');
    const safeSlot = escapeHtml(slotTitle || 'Lecture Slot');
    const safeTime = escapeHtml(lectureTime || '');
    const safeDept = escapeHtml(departmentName || '');
    const safeEnd = escapeHtml(feedbackEndLabel || '11:59 PM');
    const isDailySummary = reminderType === 'daily_5pm';
    const pendingList = Array.isArray(pendingSlotTitles) && pendingSlotTitles.length > 0
        ? pendingSlotTitles.map((s) => String(s || '').trim()).filter(Boolean)
        : [slotTitle || 'Today\'s Slots'];
    const safePendingJoined = escapeHtml(pendingList.join(', '));

    const subject = isDailySummary
        ? `Reminder (5:00 PM): Pending Faculty Feedback for Today`
        : `Reminder: Submit Faculty Feedback for ${slotTitle}`;

    const introHtml = isDailySummary
        ? `This is your <strong>5:00 PM daily reminder</strong> that faculty feedback is still pending for one or more slots today.`
        : `Your <strong>${safeSlot}</strong> session${safeTime ? ` (${safeTime})` : ''} is about to end. Please submit your faculty feedback once the slot concludes.`;

    const boxTitleHtml = isDailySummary
        ? `<strong>Pending Slots:</strong> ${safePendingJoined}`
        : `<strong>Slot:</strong> ${safeSlot}${safeTime ? ` &bull; ${safeTime}` : ''}`;

    const textBody = isDailySummary
        ? `Dear ${studentName || 'Student'},\n\nThis is your 5:00 PM reminder that your faculty feedback is still pending for: ${pendingList.join(', ')}.\nPlease submit your feedback before ${feedbackEndLabel} today.\n\nSubmit Feedback: ${feedbackUrl}\n\nRegards,\nTeam SSISM | SSES Management System`
        : `Dear ${studentName || 'Student'},\n\nYour ${slotTitle}${lectureTime ? ` (${lectureTime})` : ''} session is ending shortly. Please submit your faculty feedback before ${feedbackEndLabel} today.\n\nSubmit Feedback: ${feedbackUrl}\n\nRegards,\nTeam SSISM | SSES Management System`;

    const mailOptions = {
        from: `"SSISM Feedback Portal" <${process.env.EMAIL_USER}>`,
        to: recipient,
        subject,
        html: `
            <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 540px; margin: auto; padding: 26px; border-radius: 14px; background: #ffffff; border: 1px solid #e2e8f0;">
                <div style="text-align: center; border-bottom: 2px solid #fb923c; padding-bottom: 14px; margin-bottom: 18px;">
                    ${hasLogo ? '<img src="cid:ssismLogo" alt="SSISM Logo" width="56" style="margin-bottom: 8px;" />' : ''}
                    <h2 style="color: #ea580c; margin: 0; font-size: 19px;">${isDailySummary ? 'Pending Feedback Reminder' : 'Faculty Feedback Reminder'}</h2>
                    ${safeDept ? `<p style="color: #64748b; margin: 4px 0 0; font-size: 12px;">Department: <strong>${safeDept}</strong></p>` : ''}
                </div>

                <p style="font-size: 14px; color: #1e293b; margin-top: 0;">Dear <strong>${safeName}</strong>,</p>
                <p style="font-size: 14px; color: #334155; line-height: 1.6;">
                    ${introHtml}
                </p>

                <div style="background: #fff7ed; border: 1px solid #fed7aa; padding: 13px 16px; border-radius: 10px; margin: 16px 0;">
                    <p style="margin: 0; font-size: 13px; color: #9a3412;">
                        ${boxTitleHtml}
                    </p>
                    <p style="margin: 6px 0 0; font-size: 12px; color: #7c2d12;">
                        Feedback portal remains open until <strong>${safeEnd}</strong> today.
                    </p>
                </div>

                <div style="text-align: center; margin: 22px 0 18px;">
                    <a href="${feedbackUrl}" target="_blank" style="display: inline-block; background: #ea580c; color: #ffffff; padding: 11px 24px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 14px;">
                        Submit Feedback Now
                    </a>
                </div>

                <p style="font-size: 12px; color: #64748b; word-break: break-all;">
                    Or open this link in your browser:<br />
                    <a href="${feedbackUrl}" style="color: #ea580c;">${feedbackUrl}</a>
                </p>

                <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 18px 0;" />
                <p style="font-size: 12px; color: #64748b; margin: 0;">Regards,<br /><strong style="color: #ea580c;">Team SSISM | SSES Management System</strong></p>
            </div>
        `,
        attachments,
        text: textBody,
    };

    try {
        await mailTransporter.sendMail(mailOptions);
        return { attempted: true, sent: true };
    } catch (err) {
        console.warn(`⚠️ Feedback reminder email warning (${recipient}):`, err.message);
        return { attempted: true, sent: false, error: err.message };
    }
}

module.exports = {
    generateOTP,
    sendEmailOtp,
    sendNewUserVerificationOtp,
    sendResetLinkEmail,
    sendSupportTicketEmail,
    sendSupportStatusUpdateEmail,
    sendFeedbackReminderEmail,
    createMailTransporter,
};
