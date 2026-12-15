const SUSPICIOUS_LINK_REGEX =
  /(https?:\/\/|www\.|t\.me\/|wa\.me\/|bit\.ly\/|tinyurl\.com\/)/i;

export function containsSuspiciousLink(text: string) {
  return SUSPICIOUS_LINK_REGEX.test(text);
}

export function computeRiskScore(signals: {
  openReports: number;
  isVerified: boolean;
  accountAgeHours: number;
}) {
  let score = signals.openReports * 25;
  if (!signals.isVerified) score += 15;
  if (signals.accountAgeHours < 24) score += 20;
  return Math.min(100, score);
}
