import { Platform } from 'react-native';
import Purchases from 'react-native-purchases';

const PRO_ENTITLEMENT_ID = 'hydrapace_pro';
let configured = false;

export async function configurePurchases(apiKey?: string): Promise<boolean> {
  if (!apiKey || configured) {
    return configured;
  }
  try {
    if (Platform.OS === 'ios' || Platform.OS === 'android') {
      Purchases.configure({ apiKey });
      configured = true;
    }
  } catch {
    configured = false;
  }
  return configured;
}

export async function checkProEntitlement(fallbackFlag: boolean): Promise<boolean> {
  if (!configured) {
    return fallbackFlag;
  }
  try {
    const info = await Purchases.getCustomerInfo();
    return Boolean(info.entitlements.active[PRO_ENTITLEMENT_ID]);
  } catch {
    return fallbackFlag;
  }
}
