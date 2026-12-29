import GenotypeRecordStore, {
  GENOTYPE_RECORDS_BATCH_SIZE,
} from "../src/api/GenotypeRecordStore";

const completed = (Accession, Sample = `S-${Accession}`) => ({
  Accession,
  Sample,
  Status: "Completed",
  ServerUrl: "https://gigwa.example",
});

test("requests each accession once, including ones without records", async () => {
  const fetchRecords = jest.fn(async () => [completed("A")]);
  const store = new GenotypeRecordStore(fetchRecords);

  await Promise.all([store.ensure(["A", " B ", "A", ""]), store.ensure(["B"])]);
  await store.ensure(["A", "B"]);

  expect(fetchRecords.mock.calls).toEqual([[["A", "B"]]]);
  expect(store.isPending("B")).toBe(false);
  expect(store.getRows("B")).toEqual([]);
});

test("splits long lists at the server's limit", async () => {
  const fetchRecords = jest.fn(async () => []);
  const store = new GenotypeRecordStore(fetchRecords);
  const accessions = Array.from({ length: 50001 }, (_, i) => `A${i}`);

  await store.ensure(accessions);

  const sizes = fetchRecords.mock.calls.map(([batch]) => batch.length);
  expect(sizes).toEqual([...Array(5).fill(GENOTYPE_RECORDS_BATCH_SIZE), 1]);
  expect(accessions.every((accession) => store.isLoaded(accession))).toBe(true);
});

test("tells subscribers when records arrive", async () => {
  const store = new GenotypeRecordStore(async () => [completed("A")]);
  const seen = [];
  store.subscribe(() => seen.push([store.getVersion(), store.isPending("A")]));

  expect(store.isPending("A")).toBe(true);
  await store.ensure(["A"]);

  expect(seen).toEqual([[1, false]]);
});

test("a failed request rejects, stops pending, and is retried", async () => {
  const fetchRecords = jest
    .fn()
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce([completed("A")]);
  const store = new GenotypeRecordStore(fetchRecords);

  await expect(store.ensure(["A"])).rejects.toThrow("offline");
  expect(store.isPending("A")).toBe(false);
  expect(store.isLoaded("A")).toBe(false);

  await store.ensure(["A"]);
  expect(store.getGenotypeIds("A")).toEqual(["S-A"]);
});

test("genotype IDs come from completed rows with a sample, without repeats", async () => {
  const store = new GenotypeRecordStore(async () => [
    completed("A", "S2"),
    completed("A", " S1 "),
    completed("A", "S2"),
    { ...completed("A", "S3"), Status: "Pending" },
    completed("A", null),
  ]);
  await store.ensure(["A"]);

  expect(store.getGenotypeIds("A")).toEqual(["S2", "S1"]);
});
