/** What is hidden by something nearer costs less when the nearer thing is drawn first. */

const late = new WeakSet<object>();

/** The mesh is drawn after all others that let nothing shine through. */
export function drawLate(mesh: object): void {
	late.add(mesh);
}

export function isLate(mesh: object): boolean {
	return late.has(mesh);
}
