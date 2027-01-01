import { parseHydraDeepLink } from '@/domain/deeplink';

describe('parseHydraDeepLink', () => {
  it('parses custom hydrapace://log links with valid params', () => {
    expect(
      parseHydraDeepLink('hydrapace://log?amount=750&beverage=electrolytes&source=widget')
    ).toEqual({
      type: 'log',
      amountMl: 750,
      beverageType: 'electrolytes',
      source: 'widget',
    });

    expect(parseHydraDeepLink('hydrapace://log/?amount=500#top')).toEqual({
      type: 'log',
      amountMl: 500,
      beverageType: 'water',
      source: 'notification',
    });
  });

  it('parses Expo dev/web /log URLs and applies safe defaults for invalid query values', () => {
    expect(
      parseHydraDeepLink('exp://127.0.0.1:8081/--/log?amount=10&&beverage=lava&source=magic&empty&=&=foo')
    ).toEqual({
      type: 'log',
      amountMl: null,
      beverageType: 'water',
      source: 'notification',
    });

    expect(parseHydraDeepLink('https://app.example.com/log?amount=notnum')).toEqual({
      type: 'log',
      amountMl: null,
      beverageType: 'water',
      source: 'notification',
    });

    expect(parseHydraDeepLink('hydrapace://log')).toEqual({
      type: 'log',
      amountMl: null,
      beverageType: 'water',
      source: 'notification',
    });
  });

  it('parses history deep links across custom and Expo/web schemes', () => {
    expect(parseHydraDeepLink('hydrapace://history')).toEqual({ type: 'history' });
    expect(parseHydraDeepLink('hydrapace://history/')).toEqual({ type: 'history' });
    expect(parseHydraDeepLink('hydrapace://history/2027-01-01?tab=week#top')).toEqual({
      type: 'history',
    });
    expect(parseHydraDeepLink('exp://127.0.0.1:8081/--/history')).toEqual({ type: 'history' });
    expect(parseHydraDeepLink('exps://app.example.com/history')).toEqual({ type: 'history' });
    expect(parseHydraDeepLink('http://localhost:8081/history')).toEqual({ type: 'history' });
    expect(parseHydraDeepLink('https://app.example.com/history/')).toEqual({ type: 'history' });
  });

  it('rejects empty or non-log URLs', () => {
    expect(parseHydraDeepLink('')).toBeNull();
    expect(parseHydraDeepLink('hydrapace://settings')).toBeNull();
    expect(parseHydraDeepLink('https://example.com/home')).toBeNull();
  });
});
