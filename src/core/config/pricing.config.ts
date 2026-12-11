/**
 * KetabGap - Regional Pricing & Payment Architecture Configuration
 *
 * Strictly separates Iranian domestic (TOMAN / Zarinpal & SHABA) configuration
 * from the proposed International (USD / Paddle MoR, PayPal, Stripe, Google Play Billing)
 * configuration.
 *
 * IMPORTANT: No international payment provider SDK is activated yet.
 * International tiers reflect sustainable estimated USD pricing rather than naive IRR conversion.
 */

import type { SupportedLocale } from '../i18n/I18nContext';

export type PricingRegion = 'iranian_domestic' | 'international_usd';
export type PricingCurrency = 'TOMAN' | 'USD';

export type InternationalPaymentProviderId =
  | 'paddle_mor'
  | 'paypal'
  | 'stripe'
  | 'google_play_billing';

export type DomesticPaymentProviderId = 'zarinpal_shaba' | 'wallet_toman';

export interface SubscriptionTierConfig {
  id: 'free-reader' | 'plus-reader' | 'host-pro';
  monthlyPrice: number;
  annualMonthlyPrice: number;
  annualBilledTotal: number;
  featured?: boolean;
}

export interface InternationalProviderProposal {
  id: InternationalPaymentProviderId;
  name: string;
  role: 'merchant_of_record' | 'gateway' | 'processor' | 'native_in_app';
  feeSummary: string;
  handlesGlobalTax: boolean;
  recommendedFor: string;
  isActivated: false;
}

export interface RegionalPricingConfig {
  region: PricingRegion;
  currency: PricingCurrency;
  isCheckoutActivated: boolean;
  platformCommissionRate: number;
  paidRoomMinTicket: number;
  paidRoomMaxTicket: number;
  tiers: Record<'free-reader' | 'plus-reader' | 'host-pro', SubscriptionTierConfig>;
}

export const IRANIAN_DOMESTIC_PRICING: RegionalPricingConfig = {
  region: 'iranian_domestic',
  currency: 'TOMAN',
  isCheckoutActivated: true,
  platformCommissionRate: 0,
  paidRoomMinTicket: 10000,
  paidRoomMaxTicket: 1000000,
  tiers: {
    'free-reader': {
      id: 'free-reader',
      monthlyPrice: 0,
      annualMonthlyPrice: 0,
      annualBilledTotal: 0,
    },
    'plus-reader': {
      id: 'plus-reader',
      monthlyPrice: 89000,
      annualMonthlyPrice: 71000,
      annualBilledTotal: 852000,
      featured: true,
    },
    'host-pro': {
      id: 'host-pro',
      monthlyPrice: 199000,
      annualMonthlyPrice: 159000,
      annualBilledTotal: 1908000,
    },
  },
};

export const INTERNATIONAL_USD_PRICING: RegionalPricingConfig = {
  region: 'international_usd',
  currency: 'USD',
  isCheckoutActivated: false, // Pending user approval of payment provider architecture
  platformCommissionRate: 0.15,
  paidRoomMinTicket: 3,
  paidRoomMaxTicket: 50,
  tiers: {
    'free-reader': {
      id: 'free-reader',
      monthlyPrice: 0,
      annualMonthlyPrice: 0,
      annualBilledTotal: 0,
    },
    'plus-reader': {
      id: 'plus-reader',
      monthlyPrice: 6.99,
      annualMonthlyPrice: 5.49,
      annualBilledTotal: 65.88,
      featured: true,
    },
    'host-pro': {
      id: 'host-pro',
      monthlyPrice: 14.99,
      annualMonthlyPrice: 11.99,
      annualBilledTotal: 143.88,
    },
  },
};

export const INTERNATIONAL_PROVIDER_PROPOSALS: InternationalProviderProposal[] = [
  {
    id: 'paddle_mor',
    name: 'Paddle (Merchant of Record)',
    role: 'merchant_of_record',
    feeSummary: '5.0% + $0.50 per transaction (cards, Apple Pay, PayPal included)',
    handlesGlobalTax: true,
    recommendedFor: 'Primary Web/PWA global USD subscriptions with automated VAT/GST',
    isActivated: false,
  },
  {
    id: 'stripe',
    name: 'Stripe + Billing & Connect',
    role: 'gateway',
    feeSummary: '2.9% + $0.30 base + 0.7% Billing + 1.5% intl card + 1.0% FX',
    handlesGlobalTax: false,
    recommendedFor: 'Host/creator marketplace split payouts via Stripe Connect',
    isActivated: false,
  },
  {
    id: 'paypal',
    name: 'PayPal Subscriptions',
    role: 'processor',
    feeSummary: '2.99%–3.49% + $0.49 + 1.5% intl + 3–4% FX spread',
    handlesGlobalTax: false,
    recommendedFor: 'Secondary checkout option (ideally surfaced via Paddle)',
    isActivated: false,
  },
  {
    id: 'google_play_billing',
    name: 'Google Play Billing',
    role: 'native_in_app',
    feeSummary: '15% auto-renewing subscriptions (10% service + 5% billing)',
    handlesGlobalTax: true,
    recommendedFor: 'Android Play Store native in-app subscription distribution',
    isActivated: false,
  },
];

export function resolveRegionalPricing(locale: SupportedLocale): RegionalPricingConfig {
  return locale === 'fa' ? IRANIAN_DOMESTIC_PRICING : INTERNATIONAL_USD_PRICING;
}
