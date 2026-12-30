// Largest accession list POST /api/internalApi/genotype-records accepts.
export const GENOTYPE_RECORDS_BATCH_SIZE = 10000;
const MAX_PARALLEL_BATCHES = 4;

const cleanAccession = (accession) =>
  typeof accession === "string" ? accession.trim() : "";

/**
 * Genotype records from the Genolink database, loaded on demand for the
 * accessions the caller names and kept for the rest of the session.
 *
 * React components observe it with
 * useSyncExternalStore(store.subscribe, store.getVersion).
 */
class GenotypeRecordStore {
  /**
   * @param fetchRecords (accessions) => Promise<rows>
   * @param onRows called with every batch of rows before subscribers are told
   * @param batchSize most accessions one request may name
   */
  constructor(
    fetchRecords,
    onRows = () => {},
    batchSize = GENOTYPE_RECORDS_BATCH_SIZE,
  ) {
    this.batchSize = batchSize;
    this.fetchRecords = fetchRecords;
    this.onRows = onRows;
    this.rowsByAccession = new Map();
    this.settled = new Set();
    this.failed = new Set();
    this.inFlight = new Map();
    this.listeners = new Set();
    this.version = 0;
  }

  subscribe = (listener) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getVersion = () => this.version;

  notify() {
    this.version += 1;
    this.listeners.forEach((listener) => listener());
  }

  isLoaded(accession) {
    return this.settled.has(cleanAccession(accession));
  }

  /** Neither loaded nor failed: the answer is not known yet. */
  isPending(accession) {
    const key = cleanAccession(accession);
    return Boolean(key) && !this.settled.has(key) && !this.failed.has(key);
  }

  getRows(accession) {
    return this.rowsByAccession.get(accession) ?? [];
  }

  /** IDs of completed genotypes, unique and in database order. */
  getGenotypeIds(accession) {
    const ids = this.getRows(accession)
      .filter((row) => row.Status === "Completed" && row.Sample)
      .map((row) => String(row.Sample).trim())
      .filter(Boolean);

    return [...new Set(ids)];
  }

  /**
   * Resolves once every accession is loaded, requesting only the missing ones.
   * Rejects if any request fails; those accessions are retried by the next call.
   */
  async ensure(accessions = []) {
    const wanted = [...new Set(accessions.map(cleanAccession).filter(Boolean))];
    const missing = wanted.filter(
      (accession) =>
        !this.settled.has(accession) && !this.inFlight.has(accession),
    );
    const waiting = new Set(
      wanted
        .map((accession) => this.inFlight.get(accession))
        .filter(Boolean),
    );

    const batches = [];
    for (let i = 0; i < missing.length; i += this.batchSize) {
      batches.push(missing.slice(i, i + this.batchSize));
    }

    const loadInTurn = async () => {
      for (let batch = batches.shift(); batch; batch = batches.shift()) {
        await this.loadBatch(batch);
      }
    };

    await Promise.all([
      ...waiting,
      ...Array.from({ length: MAX_PARALLEL_BATCHES }, loadInTurn),
    ]);
  }

  loadBatch(accessions) {
    const request = this.requestBatch(accessions).finally(() => {
      accessions.forEach((accession) => this.inFlight.delete(accession));
    });

    accessions.forEach((accession) => this.inFlight.set(accession, request));
    return request;
  }

  async requestBatch(accessions) {
    try {
      const rows = await this.fetchRecords(accessions);
      const grouped = new Map();

      rows.forEach((row) => {
        if (!row?.Accession) return;
        if (!grouped.has(row.Accession)) grouped.set(row.Accession, []);
        grouped.get(row.Accession).push(row);
      });

      grouped.forEach((group, accession) =>
        this.rowsByAccession.set(accession, group),
      );
      accessions.forEach((accession) => {
        this.settled.add(accession);
        this.failed.delete(accession);
      });
      this.onRows(rows);
    } catch (error) {
      accessions.forEach((accession) => this.failed.add(accession));
      throw error;
    } finally {
      this.notify();
    }
  }
}

export default GenotypeRecordStore;
