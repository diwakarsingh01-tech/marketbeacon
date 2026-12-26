export const SITE_NAME = 'MarketBeacon Pro';
export const SITE_URL = 'https://marketbeaconpro.com';
export const COMPANY_LEGAL_NAME = 'MarketBeacon Technologies';

export const WHATSAPP_NUMBER = '919251180183';
export const WHATSAPP_DISPLAY = '+91-92511-80183';
export const WHATSAPP_BASE = `https://wa.me/${WHATSAPP_NUMBER}`;
export const waLink = (text?: string) =>
  text ? `${WHATSAPP_BASE}?text=${encodeURIComponent(text)}` : WHATSAPP_BASE;

export const SUPPORT_EMAIL = 'support@marketbeacon.pro';
export const TELEGRAM_URL = 'https://t.me/+bANpkxNzTvdmYmI9';
export const PAYMENT_PROCESSOR = 'Razorpay Software Pvt Ltd';
export const TRIAL_CODE = 'ALPHA7';
export const REFUND_WINDOW_HOURS = 48;

export const GRIEVANCE_OFFICER = {
  name: '[Designated Grievance Officer — Update Before Live Deploy]',
  designation: 'Grievance Officer (DPDP Act, 2023)',
  email: SUPPORT_EMAIL,
  phone: WHATSAPP_DISPLAY,
  address: 'MarketBeacon Technologies, [Registered Street Address, City, State — PIN Code], India',
  responseSla: 'Acknowledgement within 24 business hours; resolution within 15 working days.',
} as const;
