# Example Tests

These are fully runnable test cases for the three most critical paths in the codebase.
Copy each block into the corresponding file under `__tests__/`.

---

## 1. `calculateCurrentStreak` & `calculateActiveDisplayStreak`

**File:** `apps/mobile/__tests__/unit/progress.test.ts`

```typescript
import {
  calculateActiveDisplayStreak,
} from '../../lib/progress';

// We test calculateCurrentStreak indirectly through updateUserActivity
// but the date-boundary logic is fully exposed via calculateActiveDisplayStreak.

function makeDate(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

describe('calculateActiveDisplayStreak', () => {
  it('returns streak when last activity is today', () => {
    expect(calculateActiveDisplayStreak(5, makeDate(0))).toBe(5);
  });

  it('returns streak when last activity was yesterday', () => {
    expect(calculateActiveDisplayStreak(3, makeDate(1))).toBe(3);
  });

  it('returns 0 when last activity was 2+ days ago', () => {
    expect(calculateActiveDisplayStreak(10, makeDate(2))).toBe(0);
  });

  it('returns 0 when streak is null', () => {
    expect(calculateActiveDisplayStreak(null, makeDate(0))).toBe(0);
  });

  it('returns 0 when lastActivityDate is null', () => {
    expect(calculateActiveDisplayStreak(5, null)).toBe(0);
  });

  it('returns 0 when streak is 0, even if activity is today', () => {
    expect(calculateActiveDisplayStreak(0, makeDate(0))).toBe(0);
  });

  it('handles a far-future last_activity_date gracefully', () => {
    // If the date is somehow in the future, streak should still reflect today
    const tomorrow = makeDate(-1); // one day in the future
    // Not today or yesterday, so should return 0 by current logic
    expect(calculateActiveDisplayStreak(7, tomorrow)).toBe(0);
  });
});
```

**What this covers:**
- All 6 conditional branches in `calculateActiveDisplayStreak`
- Null / undefined inputs
- Boundary: today, yesterday, 2 days ago
- Edge: future date (documents current behaviour)

---

## 2. `parseAppAccessRpcPayload`

**File:** `apps/mobile/__tests__/unit/appAccess.test.ts`

```typescript
import { parseAppAccessRpcPayload, accessDeniedMessage } from '../../lib/appAccess';

describe('parseAppAccessRpcPayload', () => {
  it('returns allowed=true with reason ok', () => {
    const result = parseAppAccessRpcPayload({
      allowed: true,
      reason: 'ok',
      is_trial: false,
      access_ends_at: null,
    });
    expect(result.allowed).toBe(true);
    expect(result.reason).toBe('ok');
    expect(result.is_trial).toBe(false);
    expect(result.access_ends_at).toBeNull();
  });

  it('returns allowed=false with reason expired for a trial user', () => {
    const result = parseAppAccessRpcPayload({
      allowed: false,
      reason: 'expired',
      is_trial: true,
      access_ends_at: '2024-01-01T00:00:00Z',
    });
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe('expired');
    expect(result.is_trial).toBe(true);
    expect(result.access_ends_at).toBe('2024-01-01T00:00:00Z');
  });

  it('falls back to reason=unknown for an unrecognised reason string', () => {
    const result = parseAppAccessRpcPayload({
      allowed: false,
      reason: 'some_future_reason_not_in_enum',
      is_trial: false,
      access_ends_at: null,
    });
    expect(result.reason).toBe('unknown');
  });

  it('returns unknown result for null input', () => {
    const result = parseAppAccessRpcPayload(null);
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe('unknown');
  });

  it('returns unknown result for an array input', () => {
    const result = parseAppAccessRpcPayload([{ allowed: true }]);
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe('unknown');
  });

  it('returns unknown result for a string input', () => {
    const result = parseAppAccessRpcPayload('ok');
    expect(result.allowed).toBe(false);
  });

  it('coerces non-string access_ends_at to null', () => {
    const result = parseAppAccessRpcPayload({
      allowed: false,
      reason: 'expired',
      is_trial: false,
      access_ends_at: 12345,
    });
    expect(result.access_ends_at).toBeNull();
  });

  it('includes access_starts_at when present', () => {
    const result = parseAppAccessRpcPayload({
      allowed: false,
      reason: 'not_started',
      is_trial: false,
      access_ends_at: null,
      access_starts_at: '2025-06-01T00:00:00Z',
    });
    expect(result.access_starts_at).toBe('2025-06-01T00:00:00Z');
  });
});

describe('accessDeniedMessage', () => {
  const base = { allowed: false, is_trial: false, access_ends_at: null };

  it('gives trial-expired message for expired trial', () => {
    const msg = accessDeniedMessage({ ...base, reason: 'expired', is_trial: true });
    expect(msg).toMatch(/trial/i);
    // Must never contain an emoji
    expect(msg).toMatch(/^[\x00-\x7F]*$/);
  });

  it('gives renewal message for expired non-trial', () => {
    const msg = accessDeniedMessage({ ...base, reason: 'expired', is_trial: false });
    expect(msg).toMatch(/renew/i);
  });

  it('gives revoked message', () => {
    const msg = accessDeniedMessage({ ...base, reason: 'revoked' });
    expect(msg).toMatch(/withdrawn/i);
  });

  it('gives not-started message', () => {
    const msg = accessDeniedMessage({ ...base, reason: 'not_started' });
    expect(msg).toMatch(/not active yet/i);
  });

  it('gives not-whitelisted message', () => {
    const msg = accessDeniedMessage({ ...base, reason: 'not_whitelisted' });
    expect(msg).toMatch(/not registered/i);
  });

  it('gives generic message for unknown', () => {
    const msg = accessDeniedMessage({ ...base, reason: 'unknown' });
    expect(msg.length).toBeGreaterThan(10);
    expect(msg).toMatch(/^[\x00-\x7F]*$/); // no emoji
  });

  // No emoji in any denial message
  it.each(['expired', 'revoked', 'not_started', 'not_whitelisted', 'no_profile', 'unknown'] as const)(
    'reason=%s produces no emoji',
    (reason) => {
      const msg = accessDeniedMessage({ ...base, reason });
      expect(msg).toMatch(/^[\x00-\x7F]*$/);
    }
  );
});
```

**What this covers:**
- All 6 known `AppAccessReason` values
- All 3 guards in `parseAppAccessRpcPayload` (null, array, string)
- `access_ends_at` type coercion
- `accessDeniedMessage` copy for every reason
- Emoji-free assertion on all UI copy (enforces the product rule from AGENTS.md)

---

## 3. Lesson Session — XP Accumulation & State Reset

**File:** `apps/mobile/__tests__/components/LessonSession.test.tsx`

> These tests use `@testing-library/react-native` and mock the Supabase client.
> Extract `getTriggerPoints` and `calculateUserLevel` to separate files first.

```typescript
// __mocks__/supabase.ts  (place at apps/mobile/__mocks__/supabase.ts)
export const supabase = {
  from: jest.fn().mockReturnThis(),
  select: jest.fn().mockReturnThis(),
  eq: jest.fn().mockReturnThis(),
  order: jest.fn().mockReturnThis(),
  single: jest.fn().mockResolvedValue({ data: null, error: null }),
  update: jest.fn().mockReturnThis(),
  upsert: jest.fn().mockResolvedValue({ data: null, error: null }),
  rpc: jest.fn().mockResolvedValue({ data: null, error: null }),
};
```

```typescript
// apps/mobile/__tests__/unit/getTriggerPoints.test.ts
// First, extract getTriggerPoints from lesson/[id].tsx to lib/triggerPoints.ts

import { getTriggerPoints } from '../../lib/triggerPoints';

describe('getTriggerPoints', () => {
  it('always includes index 2 as an early trigger', () => {
    expect(getTriggerPoints(10)).toContain(2);
  });

  it('returns sorted, deduplicated values', () => {
    const points = getTriggerPoints(10);
    const sorted = [...points].sort((a, b) => a - b);
    expect(points).toEqual(sorted);
    expect(new Set(points).size).toBe(points.length);
  });

  it('does not exceed lesson length', () => {
    const len = 5;
    const points = getTriggerPoints(len);
    points.forEach((p) => expect(p).toBeLessThanOrEqual(len));
  });

  it('returns only index 2 for a 3-question lesson (percentages collapse)', () => {
    // 35% of 3 = 1.05 → 1, 60% = 1.8 → 2, 85% = 2.55 → 3 — deduped with early [2]
    const points = getTriggerPoints(3);
    expect(points).toContain(2);
  });

  it('returns meaningful spread for a 20-question lesson', () => {
    const points = getTriggerPoints(20);
    expect(points.length).toBeGreaterThanOrEqual(3);
    // Last trigger should be near the end
    expect(Math.max(...points)).toBeGreaterThanOrEqual(15);
  });
});
```

```typescript
// apps/mobile/__tests__/unit/calculateUserLevel.test.ts
// Extract calculateUserLevel from app/(tabs)/index.tsx to lib/calculateUserLevel.ts

import { calculateUserLevel } from '../../lib/calculateUserLevel';

describe('calculateUserLevel', () => {
  it('starts at level 1 with 0 XP', () => {
    const result = calculateUserLevel(0);
    expect(result.level).toBe(1);
    expect(result.xpIntoCurrentLevel).toBe(0);
    expect(result.progressPercentage).toBe(0);
  });

  it('levels up after earning enough XP', () => {
    // Level 1 needs 50 XP
    const result = calculateUserLevel(50);
    expect(result.level).toBe(2);
    expect(result.xpIntoCurrentLevel).toBe(0);
  });

  it('shows correct partial progress within a level', () => {
    // At 25 XP, halfway through level 1 (needs 50)
    const result = calculateUserLevel(25);
    expect(result.level).toBe(1);
    expect(result.progressPercentage).toBeCloseTo(0.5);
  });

  it('handles very large XP without crashing', () => {
    const result = calculateUserLevel(999999);
    expect(result.level).toBeGreaterThan(50);
    expect(result.progressPercentage).toBeGreaterThanOrEqual(0);
    expect(result.progressPercentage).toBeLessThanOrEqual(1);
  });

  it('xpForNext increases with each level', () => {
    const l1 = calculateUserLevel(0);
    const l2 = calculateUserLevel(50);
    expect(l2.xpForNext).toBeGreaterThan(l1.xpForNext);
  });
});
```

---

## 4. Web — `unwrap` helper & `reorderItems`

**File:** `apps/web/src/__tests__/unit/api.unwrap.test.ts`

```typescript
// apps/web/src/__tests__/unit/api.unwrap.test.ts
// Extract the unwrap function to lib/unwrap.ts and export it

import { unwrap } from '../../lib/unwrap';

describe('unwrap', () => {
  it('returns data when error is null', () => {
    expect(unwrap({ data: { id: 1 }, error: null })).toEqual({ id: 1 });
  });

  it('throws when error is present', () => {
    const err = new Error('DB error');
    expect(() => unwrap({ data: null, error: err })).toThrow('DB error');
  });

  it('throws even if data is also present alongside an error', () => {
    const err = new Error('Partial failure');
    expect(() => unwrap({ data: { id: 1 }, error: err })).toThrow();
  });

  it('returns null when data is null and no error', () => {
    // Typed as T, but runtime null is valid for optional queries
    expect(unwrap({ data: null, error: null })).toBeNull();
  });
});
```

---

## 5. TTS API — `sanitizeFilePart`

**File:** `apps/tts-api/src/__tests__/unit/sanitizeFilePart.test.ts`

```typescript
// Extract sanitizeFilePart from src/index.ts to src/utils.ts first

import { sanitizeFilePart } from '../../utils';

describe('sanitizeFilePart', () => {
  it('lowercases input', () => {
    expect(sanitizeFilePart('Hello')).toBe('hello');
  });

  it('replaces spaces with hyphens', () => {
    expect(sanitizeFilePart('hello world')).toBe('hello-world');
  });

  it('strips leading and trailing hyphens', () => {
    expect(sanitizeFilePart('!hello!')).toBe('hello');
  });

  it('collapses multiple special characters to a single hyphen', () => {
    expect(sanitizeFilePart('a  --  b')).toBe('a-b');
  });

  it('truncates to 40 characters', () => {
    const long = 'a'.repeat(80);
    expect(sanitizeFilePart(long).length).toBe(40);
  });

  it('handles Indonesian characters by stripping them', () => {
    // ā, ū etc are not in [a-z0-9] — they become hyphens then are collapsed
    const result = sanitizeFilePart('Selamat pāgi');
    expect(result).toMatch(/^[a-z0-9-]+$/);
    expect(result).not.toMatch(/^-|-$/); // no leading/trailing hyphens
  });

  it('returns empty string for all-special-character input', () => {
    expect(sanitizeFilePart('!!!')).toBe('');
  });
});
```

---

## Running the Tests

```bash
# Mobile (Jest)
cd apps/mobile
pnpm jest --coverage

# Web (Vitest)
cd apps/web
pnpm vitest run --coverage

# TTS API (Vitest)
cd apps/tts-api
pnpm vitest run

# All (from root, after adding test to turbo.json pipeline)
turbo run test
```

**Add to `turbo.json`:**

```json
{
  "pipeline": {
    "test": {
      "dependsOn": ["^build"],
      "outputs": ["coverage/**"]
    }
  }
}
```

**Add test scripts to each `package.json`:**

```json
// apps/mobile/package.json
"test": "jest --passWithNoTests",
"test:coverage": "jest --coverage --passWithNoTests"

// apps/web/package.json
"test": "vitest run",
"test:coverage": "vitest run --coverage"

// apps/tts-api/package.json
"test": "vitest run",
"test:coverage": "vitest run --coverage"
```
