// Proves: an old-format (v1, bare-array) saved object loaded by the new code
// migrates forward with every subject intact, and the OLD key is never touched.
//
// Run: node scripts/migration-proof.ts

export {};

// Minimal localStorage stand-in so this can run under plain Node.
class FakeStorage {
	private store = new Map<string, string>();
	getItem(key: string): string | null {
		return this.store.has(key) ? this.store.get(key)! : null;
	}
	setItem(key: string, value: string): void {
		this.store.set(key, value);
	}
	dump() {
		return Object.fromEntries(this.store);
	}
}
(globalThis as any).localStorage = new FakeStorage();

const { OLD_STORAGE_KEY, STORAGE_KEY, loadFromStorage, saveToStorage } = await import('../src/lib/calculatorStorage.ts');

function assert(cond: boolean, msg: string) {
	if (!cond) throw new Error(`FAILED: ${msg}`);
	console.log(`OK: ${msg}`);
}

// 1. Seed localStorage with data in the OLD, unversioned, bare-array format —
//    exactly what real users have sitting under cma-calculator-subjects today.
const oldFormatData = [
	{ name: 'Data Structures', present: 38, total: 42 },
	{ name: 'Thermodynamics', present: 20, total: 30 },
	{ name: 'Elective — Ethics', present: 5, total: 5 },
];
localStorage.setItem(OLD_STORAGE_KEY, JSON.stringify(oldFormatData));
console.log('\nSeeded OLD_STORAGE_KEY with v1 data:', JSON.stringify(oldFormatData));

// 2. New code loads — should migrate the old data forward, not lose anything.
const result = loadFromStorage();
console.log('\nloadFromStorage() result:', JSON.stringify(result, null, 2));

assert(result.ok === true, 'load succeeds from v1-only storage');
if (!result.ok) throw new Error('unreachable');
assert(result.migratedFrom === 'v1', 'result reports migratedFrom: v1');
assert(result.data.version === 2, 'migrated data is tagged version 2');
assert(result.data.target === 75, 'migrated data gets the default target (75)');
assert(result.data.subjects.length === oldFormatData.length, 'subject count is preserved');
oldFormatData.forEach((s, i) => {
	const m = result.data.subjects[i];
	assert(m.name === s.name && m.present === s.present && m.total === s.total, `subject "${s.name}" survives intact`);
});

// 3. Simulate the app persisting the migrated data (writes to the NEW key only).
saveToStorage(result.data);

// 4. Prove the OLD key was never written to or altered by any of this.
const storeAfter = (localStorage as any).dump();
assert(storeAfter[OLD_STORAGE_KEY] === JSON.stringify(oldFormatData), 'OLD_STORAGE_KEY is byte-for-byte untouched');
assert(storeAfter[STORAGE_KEY] === JSON.stringify(result.data), 'NEW key now holds the migrated v2 data');

console.log('\nFinal localStorage contents:', JSON.stringify(storeAfter, null, 2));
console.log('\nAll assertions passed.');
