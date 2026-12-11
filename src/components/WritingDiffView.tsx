import React from 'react';

export interface DiffToken {
  type: 'same' | 'del' | 'add';
  text: string;
}

/**
 * Word-level Longest Common Subsequence (LCS) Diff for Santa/Grammarly-grade Writing Upgrades.
 */
export function computeWordDiff(original: string, upgraded: string): DiffToken[] {
  const a = original.trim().split(/\s+/).filter(Boolean);
  const b = upgraded.trim().split(/\s+/).filter(Boolean);
  const m = a.length;
  const n = b.length;

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      if (a[i].toLowerCase() === b[j].toLowerCase()) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const out: DiffToken[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i].toLowerCase() === b[j].toLowerCase()) {
      out.push({ type: 'same', text: b[j] });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      out.push({ type: 'del', text: a[i] });
      i += 1;
    } else {
      out.push({ type: 'add', text: b[j] });
      j += 1;
    }
  }
  while (i < m) {
    out.push({ type: 'del', text: a[i] });
    i += 1;
  }
  while (j < n) {
    out.push({ type: 'add', text: b[j] });
    j += 1;
  }
  return out;
}

export const WritingDiffView: React.FC<{ original: string; upgraded: string }> = ({
  original,
  upgraded,
}) => {
  const tokens = computeWordDiff(original, upgraded);
  return (
    <div className="rounded border border-stone-200 bg-white px-3 py-2 exam-serif text-[13px] leading-6 text-stone-800">
      {tokens.map((tok, idx) => {
        if (tok.type === 'del') {
          return (
            <span
              key={idx}
              className="mx-0.5 rounded bg-rose-100 px-1 text-rose-800 line-through decoration-rose-500"
            >
              {tok.text}
            </span>
          );
        }
        if (tok.type === 'add') {
          return (
            <span
              key={idx}
              className="mx-0.5 rounded bg-emerald-100 px-1 font-semibold text-emerald-900"
            >
              {tok.text}
            </span>
          );
        }
        return (
          <span key={idx} className="mx-0.5">
            {tok.text}
          </span>
        );
      })}
    </div>
  );
};
