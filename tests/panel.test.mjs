import assert from "node:assert/strict";
import { test } from "node:test";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { documentQuery } from "../client/document-query.ts";

const tick = () => new Promise(resolve => setTimeout(resolve, 0));
function deferred() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
}

test("view updates reuse the open file's render and prepared pages", async () => {
  const client = new QueryClient();
  const bytes = new Uint8Array([11]);
  let renders = 0;
  let preparations = 0;
  const render = async input => {
    assert.equal(input, bytes);
    renders++;
    return { pages: ["page"] };
  };
  const prepare = svg => { preparations++; return { uri: svg, width: 100, height: 120 }; };
  const options = () => documentQuery(bytes, render, prepare);
  const observer = new QueryObserver(client, options());
  const unsubscribe = observer.subscribe(() => {});
  await tick();
  observer.setOptions(options());
  await tick();
  assert.deepEqual(observer.getCurrentResult().data, [{ uri: "page", width: 100, height: 120 }]);
  assert.equal(renders, 1);
  assert.equal(preparations, 1);
  unsubscribe();
  client.clear();
});

test("superseded or unmounted renders never prepare or display their late pages", async () => {
  const pending = [deferred(), deferred(), deferred()];
  const prepared = [];
  const options = id => documentQuery(
    new Uint8Array([id]),
    input => pending[input[0]].promise,
    page => { prepared.push(page); return { uri: page, width: 10, height: 20 }; },
  );
  const client = new QueryClient();
  const observer = new QueryObserver(client, options(0));
  const unsubscribe = observer.subscribe(() => {});
  observer.setOptions(options(1));
  pending[1].resolve({ pages: ["current"] });
  pending[0].resolve({ pages: ["stale"] });
  await tick();
  assert.equal(observer.getCurrentResult().data[0].uri, "current");
  observer.setOptions(options(2));
  assert.equal(observer.getCurrentResult().data, undefined);
  unsubscribe();
  pending[2].resolve({ pages: ["closed"] });
  await tick();
  assert.deepEqual(prepared, ["current"]);
  client.clear();
});

test("empty files and page preparation failures surface as query errors", async () => {
  const client = new QueryClient();
  const empty = documentQuery(new Uint8Array(), async () => ({ pages: [] }), () => {});
  await assert.rejects(client.fetchQuery(empty), /no pages/i);
  const invalid = documentQuery(new Uint8Array([1]), async () => ({ pages: ["invalid"] }), () => {
    throw new Error("Invalid page");
  });
  await assert.rejects(client.fetchQuery(invalid), /Invalid page/);
  client.clear();
});

test("pages are prepared in slices and closing the panel stops preparation", async () => {
  const prepared = [];
  const options = documentQuery(new Uint8Array([3]), async () => ({ pages: ["a", "b", "c", "d"] }),
    (svg, index) => { prepared.push([svg, index]); return { uri: svg, width: 1, height: 1 }; });
  const controller = new AbortController();
  const result = options.queryFn({ signal: controller.signal });
  await new Promise(resolve => setImmediate(resolve));
  controller.abort();
  await assert.rejects(result);
  assert.ok(prepared.length >= 1 && prepared.length < 4, String(prepared.length));
  assert.deepEqual(prepared[0], ["a", 0]);
});
