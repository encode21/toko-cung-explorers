import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const source = readFileSync(
  new URL("../src/services/world/gateway-http.ts", import.meta.url),
  "utf8",
);
const js = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { clientIp, rateLimitError, backendErrorMessage, UNREACHABLE_MESSAGE } = await import(
  "data:text/javascript," + encodeURIComponent(js)
);

test("clientIp prefers Cloudflare, then nginx, then forwarded-for", () => {
  assert.equal(
    clientIp(new Headers({ "cf-connecting-ip": "1.2.3.4", "x-real-ip": "9.9.9.9" })),
    "1.2.3.4",
  );
  assert.equal(clientIp(new Headers({ "x-real-ip": "9.9.9.9" })), "9.9.9.9");
  assert.equal(clientIp(new Headers({ "x-forwarded-for": "5.6.7.8, 10.0.0.1" })), "5.6.7.8");
  assert.equal(clientIp(new Headers({ "cf-connecting-ip": "2001:db8::1" })), "2001:db8::1");
});

test("clientIp rejects junk", () => {
  assert.equal(clientIp(new Headers()), null);
  assert.equal(clientIp(new Headers({ "cf-connecting-ip": "1.2.3.4; drop" })), null);
  assert.equal(clientIp(new Headers({ "x-real-ip": "not-an-ip" })), null);
});

test("authentication limits identify the blocked step and preserve Retry-After", () => {
  assert.deepEqual(rateLimitError("pin/request", "42"), {
    message: "Terlalu banyak permintaan kode. Coba lagi dalam 42 detik ya.",
    retryAfter: 42,
  });
  for (const path of ["pin/setup", "pin/reset"]) {
    assert.match(rateLimitError(path, "300").message, /verifikasi.*5 menit/);
  }
  assert.match(rateLimitError("login", null).message, /percobaan masuk.*Tunggu sebentar/);
  assert.match(rateLimitError("register", "60").message, /pendaftaran.*60 detik/);
  assert.equal(rateLimitError("pin/request", "abc").retryAfter, undefined);
  assert.equal(rateLimitError("me", "600").message, "Lagi ramai nih. Coba lagi dalam 10 menit ya.");
});

test("boat cooldown and quota responses keep their gameplay meaning without leaking other 429s", () => {
  for (const message of [
    "Rapikan jaring dulu sebentar.",
    "Jatah melaut hari ini habis. Kembali besok (hari game).",
    "Ada awak yang jatah melautnya habis hari ini.",
  ]) {
    assert.deepEqual(rateLimitError("boat", null, message), { message });
    assert.equal(rateLimitError("boat", "3", message).retryAfter, 3);
    assert.notEqual(rateLimitError("login", null, message).message, message);
  }
  assert.doesNotMatch(rateLimitError("boat", null, "SQLSTATE: URL_ERROR").message, /SQL|URL/);
});

test("backendErrorMessage keeps Laravel copy but never leaks internals", () => {
  assert.equal(backendErrorMessage(422, "Nama sudah dipakai."), "Nama sudah dipakai.");
  assert.equal(
    backendErrorMessage(503, "Layanan World sedang disiapkan."),
    "Layanan World sedang disiapkan.",
  );
  assert.equal(backendErrorMessage(500, "Undefined index: foo"), UNREACHABLE_MESSAGE);
  assert.equal(
    backendErrorMessage(503, "Tidak terjangkau https://cashier.tokocung.com (fetch failed)."),
    UNREACHABLE_MESSAGE,
  );
  assert.equal(backendErrorMessage(503, "Cek TOKO_CUNG_API_URL"), UNREACHABLE_MESSAGE);
  assert.equal(
    backendErrorMessage(400, "SQLSTATE[23000]: Integrity constraint"),
    "Permintaan tidak dapat diproses.",
  );
  assert.equal(backendErrorMessage(404, "  "), "Permintaan tidak dapat diproses.");
  assert.doesNotMatch(UNREACHABLE_MESSAGE, /https?:|_URL|Laravel|fetch/);
});
