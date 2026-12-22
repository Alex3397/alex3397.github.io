const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");

const codigo = fs.readFileSync(path.join(__dirname, "offline.js"), "utf8");

test("arquivo local explica a limitação sem tentar registrar o service worker", () => {
  const dom = new JSDOM("<body></body>", { url: "file:///projetos.html", runScripts: "outside-only" });
  let registros = 0;
  Object.defineProperty(dom.window, "isSecureContext", { value: true });
  Object.defineProperty(dom.window.navigator, "serviceWorker", { value: { register: () => { registros++; } } });
  dom.window.eval(codigo);
  assert.equal(registros, 0);
  assert.match(dom.window.document.querySelector('[role="status"]').textContent, /HTML diretamente.*localhost/);
  dom.window.close();
});

test("falhas reais de registro em HTTPS continuam visíveis", async () => {
  const dom = new JSDOM("<body><script src='/scripts/offline.js'></script></body>", { url: "https://site.test/projetos.html", runScripts: "outside-only" });
  Object.defineProperty(dom.window, "isSecureContext", { value: true });
  Object.defineProperty(dom.window.document, "currentScript", { value: dom.window.document.querySelector("script") });
  Object.defineProperty(dom.window.navigator, "serviceWorker", { value: { register: () => Promise.reject(new Error("falha de registro")) } });
  dom.window.eval(codigo);
  await new Promise((resolve) => setImmediate(resolve));
  assert.match(dom.window.document.querySelector('[role="status"]').textContent, /falha de registro/);
  dom.window.close();
});
