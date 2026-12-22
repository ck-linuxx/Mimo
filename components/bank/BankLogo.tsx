import React from 'react';
import { Feather } from '@expo/vector-icons';
import { BANK_LOGO_LOADERS } from './logoLoaders';

export const BANK_ICON_PREFIX = 'bank:';

/** Converts the value stored in `icon` (`bank:<code>`) to the bank code. */
export function parseBankIcon(icon?: string | null): number | null {
  if (!icon || !icon.startsWith(BANK_ICON_PREFIX)) return null;
  const code = Number(icon.slice(BANK_ICON_PREFIX.length));
  return Number.isFinite(code) ? code : null;
}

export function toBankIcon(code: number): string {
  return `${BANK_ICON_PREFIX}${code}`;
}

type BankLogoProps = {
  code: number;
  size?: number;
  /** Color of the fallback icon used when the bank has no logo. */
  fallbackColor?: string;
};

/** Renders the bank logo React component (lazy-loaded). */
export const BankLogo = React.memo(function BankLogo({
  code,
  size = 24,
  fallbackColor = '#888',
}: BankLogoProps) {
  const loader = BANK_LOGO_LOADERS[code];

  if (!loader) {
    return <Feather name="briefcase" size={size * 0.85} color={fallbackColor} />;
  }

  const Logo = loader();
  return <Logo width={size} height={size} />;
});

type EntityIconProps = {
  icon?: string | null;
  color: string;
  size?: number;
  fallback?: React.ComponentProps<typeof Feather>['name'];
};

/** Renders the bank logo when `icon` is `bank:<code>`; otherwise a Feather icon. */
export function EntityIcon({ icon, color, size = 20, fallback = 'briefcase' }: EntityIconProps) {
  const code = parseBankIcon(icon);
  if (code != null) return <BankLogo code={code} size={size} fallbackColor={color} />;
  return (
    <Feather
      name={(icon as React.ComponentProps<typeof Feather>['name']) ?? fallback}
      size={size}
      color={color}
    />
  );
}
