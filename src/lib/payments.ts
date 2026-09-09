export interface PaymentAddress {
  street: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
}

export interface PaymentIntent {
  reference: string;
  amount: number;
  provider: string;
}

export interface PaymentProvider {
  name: string;
  createIntent(amount: number, address: PaymentAddress): Promise<PaymentIntent>;
  confirmIntent(reference: string): Promise<{ ok: boolean }>;
}

class MockPaymentProvider implements PaymentProvider {
  name = "mock";

  async createIntent(amount: number): Promise<PaymentIntent> {
    const stamp = Date.now().toString(36).toUpperCase();
    return { reference: `mock_pi_${stamp}_secret_mock`, amount, provider: this.name };
  }

  async confirmIntent(): Promise<{ ok: boolean }> {
    return { ok: true };
  }
}

class DisabledStripeProvider implements PaymentProvider {
  name = "stripe-disabled";

  async createIntent(): Promise<PaymentIntent> {
    throw new Error("Stripe is disabled in offline mode. Set PAYMENTS_PROVIDER=mock.");
  }

  async confirmIntent(): Promise<{ ok: boolean }> {
    throw new Error("Stripe is disabled in offline mode.");
  }
}

export function paymentProvider(): PaymentProvider {
  const selected = process.env.PAYMENTS_PROVIDER ?? "mock";
  if (selected === "stripe") return new DisabledStripeProvider();
  return new MockPaymentProvider();
}
