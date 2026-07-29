export type ClientAssetKind = 'javascript' | 'stylesheet';
export type ClientAssetSizeMetric = 'gzipBytes' | 'rawBytes';

export interface ClientAssetSize {
  gzipBytes: number;
  rawBytes: number;
}

export type ClientAssetSizes = Record<ClientAssetKind, ClientAssetSize>;

export interface ClientPerformanceBudgetViolation {
  actualBytes: number;
  assetKind: ClientAssetKind;
  limitBytes: number;
  metric: ClientAssetSizeMetric;
}

export const clientPerformanceBudgets: ClientAssetSizes = {
  javascript: {
    gzipBytes: 250_000,
    rawBytes: 900_000,
  },
  stylesheet: {
    gzipBytes: 15_000,
    rawBytes: 76_000,
  },
};

export function evaluateClientPerformanceBudget(
  sizes: ClientAssetSizes,
  budgets: ClientAssetSizes = clientPerformanceBudgets,
) {
  const violations: ClientPerformanceBudgetViolation[] = [];

  for (const assetKind of ['javascript', 'stylesheet'] as const) {
    for (const metric of ['rawBytes', 'gzipBytes'] as const) {
      if (sizes[assetKind][metric] > budgets[assetKind][metric]) {
        violations.push({
          actualBytes: sizes[assetKind][metric],
          assetKind,
          limitBytes: budgets[assetKind][metric],
          metric,
        });
      }
    }
  }

  return violations;
}

export function formatClientAssetSize(bytes: number) {
  return `${(bytes / 1000).toFixed(2)} kB`;
}
