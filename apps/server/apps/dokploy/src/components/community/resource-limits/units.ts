// Own work of Timidlly. The original keeps a paid, separately licensed part here, which is not in this app.
/** Bytes as "512 MB" or "2 GB". */
export const formatMemory = (value: string | number) => {
	const mb = Number(value) / 1024 / 1024;
	if (!Number.isFinite(mb)) return String(value);
	return mb >= 1024 ? `${+(mb / 1024).toFixed(2)} GB` : `${+mb.toFixed(1)} MB`;
};
/** Billionths of a CPU as "0.5 CPU". */
export const formatCpu = (value: string | number) => {
	const cpu = Number(value) / 1e9;
	return Number.isFinite(cpu) ? `${+cpu.toFixed(2)} CPU` : String(value);
};
