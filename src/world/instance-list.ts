/** Growing arrays for one instanced draw call. Rewriting them does not allocate. */

export class InstanceList<Kind extends string = string> {
	readonly data = {} as Record<Kind, Float32Array<ArrayBuffer>>;
	count = 0;
	/** True since the arrays were replaced; the owner uploads them anew and resets it. */
	grown = false;
	private readonly kinds: readonly Kind[];
	/** What the GPU holds, see `takeChange`. */
	private readonly sent = {} as Record<Kind, Float32Array<ArrayBuffer>>;

	constructor(
		readonly strides: Record<Kind, number>,
		private capacity: number,
	) {
		this.kinds = Object.keys(strides) as Kind[];
		for (const kind of this.kinds) {
			this.data[kind] = new Float32Array(capacity * strides[kind]);
			this.sent[kind] = this.data[kind].slice();
		}
	}

	begin(): void {
		this.count = 0;
	}

	/** Reserves the next slot and returns its index. */
	add(): number {
		if (this.count === this.capacity) {
			this.capacity *= 2;
			for (const kind of this.kinds) {
				const larger = new Float32Array(this.capacity * this.strides[kind]);
				larger.set(this.data[kind]);
				this.data[kind] = larger;
			}
			this.grown = true;
		}
		return this.count++;
	}

	/**
	 * True when the entries differ from those at the last call that returned true. Sending
	 * buffers costs weak graphics far more than comparing them.
	 */
	takeChange(): boolean {
		let changed = false;
		for (const kind of this.kinds) {
			const data = this.data[kind];
			if (this.sent[kind].length !== data.length) {
				// New arrays go to the GPU as a whole.
				this.sent[kind] = data.slice();
				changed = true;
				continue;
			}
			const sent = this.sent[kind];
			const length = this.count * this.strides[kind];
			let from = 0;
			while (from < length && sent[from] === data[from]) from++;
			if (from === length) continue;
			changed = true;
			for (let i = from; i < length; i++) sent[i] = data[i] as number;
		}
		return changed;
	}
}

/** Column-major matrix. The front (+z) of the model turns to (sin, cos) in x and z. */
export function writePlacement(
	target: Float32Array,
	offset: number,
	sin: number,
	cos: number,
	scale: number,
	x: number,
	y: number,
	z: number,
): void {
	target[offset] = cos * scale;
	target[offset + 1] = 0;
	target[offset + 2] = -sin * scale;
	target[offset + 3] = 0;
	target[offset + 4] = 0;
	target[offset + 5] = scale;
	target[offset + 6] = 0;
	target[offset + 7] = 0;
	target[offset + 8] = sin * scale;
	target[offset + 9] = 0;
	target[offset + 10] = cos * scale;
	target[offset + 11] = 0;
	target[offset + 12] = x;
	target[offset + 13] = y;
	target[offset + 14] = z;
	target[offset + 15] = 1;
}
