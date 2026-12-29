import { genesysApi } from "../src/pages/Home";

const respond = (url) =>
  url.includes("/overview")
    ? { filterCode: "overview-code", suggestions: {}, overview: {} }
    : { content: [], totalElements: 0, filterCode: "query-code" };

afterEach(() => jest.restoreAllMocks());

test("Reset returns the filterCode of the reset query, so More Results stays filtered", async () => {
  const post = jest
    .spyOn(genesysApi, "post")
    .mockImplementation(async (url) => respond(url));

  const filterCode = await genesysApi.resetFilter(jest.fn(), false, ["AUS165"]);
  expect(filterCode).toBe("query-code");

  post.mockClear();
  post.mockImplementation(async () => ({ content: [] }));
  await genesysApi.fetchMoreResults({
    filterCode,
    passportCurrentPage: 0,
    pageSize: 500,
    dispatch: jest.fn(),
    searchResults: [],
  });
  expect(post.mock.calls[0][0]).toContain("f=query-code");
});
