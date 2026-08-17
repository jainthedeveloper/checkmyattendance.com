export type Subject = { name: string; present: number; total: number };

export interface StoredDataV2 {
	version: 2;
	subjects: Subject[];
	target: number;
}

// The original, unversioned shape this app shipped with: a bare JSON array.
// Never written to again — kept forever as an untouched recovery copy.
export const OLD_STORAGE_KEY = 'cma-calculator-subjects';
export const STORAGE_KEY = 'cma-calculator-v2';

export const DEFAULT_TARGET = 75;
export const DEFAULT_SUBJECTS: Subject[] = [{ name: 'Subject 1', present: 0, total: 0 }];

export type LoadResult =
	| { ok: true; data: StoredDataV2; migratedFrom?: 'v1' }
	| { ok: false; raw: string; error: string; recovery?: StoredDataV2 };

function isSubject(x: unknown): x is Subject {
	if (typeof x !== 'object' || x === null) return false;
	const s = x as Record<string, unknown>;
	return (
		typeof s.name === 'string' &&
		typeof s.present === 'number' &&
		Number.isFinite(s.present) &&
		typeof s.total === 'number' &&
		Number.isFinite(s.total)
	);
}

function isSubjectArray(x: unknown): x is Subject[] {
	return Array.isArray(x) && x.every(isSubject);
}

function isStoredDataV2(x: unknown): x is StoredDataV2 {
	if (typeof x !== 'object' || x === null) return false;
	const d = x as Record<string, unknown>;
	return d.version === 2 && isSubjectArray(d.subjects) && typeof d.target === 'number';
}

// Converts an arbitrary parsed JSON value into the current versioned shape.
// Recognizes: the current v2 shape, and the original unversioned bare-array shape.
// Returns null if the value doesn't match any known shape.
export function migrate(parsed: unknown): StoredDataV2 | null {
	if (isStoredDataV2(parsed)) return parsed;
	if (isSubjectArray(parsed) && parsed.length) {
		return { version: 2, subjects: parsed, target: DEFAULT_TARGET };
	}
	return null;
}

export function parseStoredData(raw: string): { data: StoredDataV2 } | { error: string } {
	let parsed: unknown;
	try {
		parsed = JSON.parse(raw);
	} catch (e) {
		return { error: `Not valid JSON: ${e instanceof Error ? e.message : String(e)}` };
	}
	const migrated = migrate(parsed);
	if (!migrated) return { error: 'Data does not match any recognized attendance data shape.' };
	return { data: migrated };
}

function freshDefault(): StoredDataV2 {
	return { version: 2, subjects: DEFAULT_SUBJECTS.map((s) => ({ ...s })), target: DEFAULT_TARGET };
}

// Never returns a default/empty state unless no prior data was ever found —
// a failed read surfaces as ok:false instead of falling back to defaults,
// so a caller can never overwrite real (but unreadable) data with an empty one.
export function loadFromStorage(): LoadResult {
	let newRaw: string | null;
	try {
		newRaw = localStorage.getItem(STORAGE_KEY);
	} catch (e) {
		return { ok: false, raw: '', error: `localStorage is not accessible: ${e instanceof Error ? e.message : String(e)}` };
	}

	if (newRaw !== null) {
		const result = parseStoredData(newRaw);
		if ('data' in result) return { ok: true, data: result.data };

		let oldRaw: string | null = null;
		try {
			oldRaw = localStorage.getItem(OLD_STORAGE_KEY);
		} catch {
			oldRaw = null;
		}
		const recoveryResult = oldRaw !== null ? parseStoredData(oldRaw) : null;
		return {
			ok: false,
			raw: newRaw,
			error: result.error,
			recovery: recoveryResult && 'data' in recoveryResult ? recoveryResult.data : undefined,
		};
	}

	let oldRaw: string | null;
	try {
		oldRaw = localStorage.getItem(OLD_STORAGE_KEY);
	} catch (e) {
		return { ok: false, raw: '', error: `localStorage is not accessible: ${e instanceof Error ? e.message : String(e)}` };
	}

	if (oldRaw !== null) {
		const result = parseStoredData(oldRaw);
		if ('data' in result) return { ok: true, data: result.data, migratedFrom: 'v1' };
		return { ok: false, raw: oldRaw, error: result.error };
	}

	return { ok: true, data: freshDefault() };
}

export function saveToStorage(data: StoredDataV2): void {
	localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export function exportFileName(): string {
	const d = new Date();
	const pad = (n: number) => String(n).padStart(2, '0');
	return `checkmyattendance-backup-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`;
}
