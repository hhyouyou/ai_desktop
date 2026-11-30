import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PORT = 9341;
const BASE = process.env.TOWN_BASE || "http://127.0.0.1:4310";
const OUT_DIR = path.join(process.cwd(), ".tmp");
fs.mkdirSync(OUT_DIR, { recursive: true });

const chrome = spawn(
  CHROME,
  [
    "--headless=new",
    "--no-sandbox",
    "--enable-unsafe-swiftshader",
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--hide-scrollbars",
    "--disable-dev-shm-usage",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${path.join(OUT_DIR, "model-lab-check-profile")}`,
    "--window-size=1440,960",
    "about:blank",
  ],
  { stdio: "ignore" },
);

function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    const pending = new Map();
    const events = [];
    let seq = 0;
    ws.addEventListener("open", () => {
      resolve({
        events,
        send(method, params = {}) {
          const id = ++seq;
          return new Promise((res, rej) => {
            pending.set(id, { res, rej });
            ws.send(JSON.stringify({ id, method, params }));
          });
        },
        close() {
          ws.close();
        },
      });
    });
    ws.addEventListener("message", (event) => {
      const message = JSON.parse(event.data);
      if (message.id && pending.has(message.id)) {
        const { res, rej } = pending.get(message.id);
        pending.delete(message.id);
        if (message.error) rej(new Error(JSON.stringify(message.error)));
        else res(message.result);
      } else {
        events.push(message);
      }
    });
    ws.addEventListener("error", reject);
  });
}

async function evaluate(cdp, expression) {
  const response = await cdp.send("Runtime.evaluate", {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (response.exceptionDetails) throw new Error(JSON.stringify(response.exceptionDetails));
  return response.result?.value;
}

async function waitFor(cdp, expression, timeout = 20000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    if (await evaluate(cdp, expression)) return;
    await new Promise((resolve) => setTimeout(resolve, 120));
  }
  throw new Error(`Timed out: ${expression}`);
}

async function screenshot(cdp, name) {
  const result = await cdp.send("Page.captureScreenshot", { format: "png", fromSurface: true });
  fs.writeFileSync(path.join(OUT_DIR, name), Buffer.from(result.data, "base64"));
}

async function main() {
  let cdp;
  try {
    const started = Date.now();
    while (Date.now() - started < 20000) {
      try {
        const response = await fetch(`http://127.0.0.1:${PORT}/json/version`);
        if (response.ok) break;
      } catch {
        // Chrome is still starting.
      }
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
    const targetResponse = await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: "PUT" });
    const target = await targetResponse.json();
    cdp = await connect(target.webSocketDebuggerUrl);
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Log.enable");

    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1440,
      height: 960,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await cdp.send("Page.navigate", { url: `${BASE}/town/models?id=workshop` });
    await waitFor(cdp, `!!document.querySelector('.model-canvas-host canvas') && !document.querySelector('.model-stage-message')`);

    const initial = await evaluate(
      cdp,
      `(() => {
        const canvas = document.querySelector('.model-canvas-host canvas');
        const gl = canvas && (canvas.getContext('webgl2') || canvas.getContext('webgl'));
        return {
          title: document.querySelector('.model-heading h1')?.textContent,
          models: document.querySelectorAll('.model-list-item').length,
          canvas: canvas ? canvas.width + 'x' + canvas.height : null,
          webgl: !!gl,
          stats: document.querySelector('.model-inspector')?.innerText,
          overflow: document.documentElement.scrollWidth > innerWidth,
        };
      })()`,
    );
    assert.equal(initial.title, "工坊");
    assert.equal(initial.models, 37);
    assert.equal(initial.webgl, true);
    assert.equal(initial.overflow, false);
    assert.ok(!initial.stats.includes("—"));
    await screenshot(cdp, "model-lab-desktop.png");

    await evaluate(cdp, `[...document.querySelectorAll('.model-toolbar-actions button')].find((node) => node.textContent === '院落环境')?.click()`);
    await waitFor(
      cdp,
      `document.querySelector('.model-toolbar-actions button')?.getAttribute('aria-pressed') === 'false' && !document.querySelector('.model-inspector')?.innerText.includes('—')`,
    );
    const singleStats = await evaluate(cdp, `document.querySelector('.model-inspector')?.innerText`);
    assert.notEqual(singleStats, initial.stats);
    await screenshot(cdp, "model-lab-workshop-single.png");
    await evaluate(cdp, `[...document.querySelectorAll('.model-toolbar-actions button')].find((node) => node.textContent === '院落环境')?.click()`);
    await waitFor(cdp, `document.querySelector('.model-toolbar-actions button')?.getAttribute('aria-pressed') === 'true'`);

    await evaluate(
      cdp,
      `(() => {
        const target = [...document.querySelectorAll('.model-list-item')].find((node) => node.innerText.includes('咖啡馆'));
        target?.click();
      })()`,
    );
    await waitFor(cdp, `document.querySelector('.model-heading h1')?.textContent === '咖啡馆' && !document.querySelector('.model-inspector')?.innerText.includes('—')`);
    const switched = await evaluate(
      cdp,
      `({ title: document.querySelector('.model-heading h1')?.textContent, url: location.search, stats: document.querySelector('.model-inspector')?.innerText })`,
    );
    assert.equal(switched.url, "?id=cafe");

    await evaluate(cdp, `[...document.querySelectorAll('.model-display-modes button')].find((node) => node.textContent === '白模')?.click()`);
    await waitFor(cdp, `[...document.querySelectorAll('.model-display-modes button')].find((node) => node.textContent === '白模')?.getAttribute('aria-pressed') === 'true'`);
    await evaluate(cdp, `[...document.querySelectorAll('.model-display-modes button')].find((node) => node.textContent === '线框')?.click()`);
    await waitFor(cdp, `[...document.querySelectorAll('.model-display-modes button')].find((node) => node.textContent === '线框')?.getAttribute('aria-pressed') === 'true'`);
    await evaluate(cdp, `[...document.querySelectorAll('.model-display-modes button')].find((node) => node.textContent === '材质')?.click()`);

    await evaluate(
      cdp,
      `[...document.querySelectorAll('.model-list-item')].find((node) => node.innerText.includes('工坊 V2'))?.click()`,
    );
    await waitFor(cdp, `document.querySelector('.model-heading h1')?.textContent === '工坊 V2' && !document.querySelector('.model-inspector')?.innerText.includes('—')`);
    await screenshot(cdp, "model-lab-workshop-v2.png");

    for (let index = 0; index < initial.models; index += 1) {
      await evaluate(cdp, `document.querySelectorAll('.model-list-item')[${index}]?.click()`);
      await waitFor(
        cdp,
        `document.querySelectorAll('.model-list-item')[${index}]?.getAttribute('aria-pressed') === 'true' && !document.querySelector('.model-inspector')?.innerText.includes('—')`,
      );
    }

    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 390,
      height: 844,
      deviceScaleFactor: 1,
      mobile: true,
    });
    await cdp.send("Page.navigate", { url: `${BASE}/town/models?id=nature-tree` });
    await waitFor(cdp, `document.querySelector('.model-heading h1')?.textContent === '基础乔木' && !!document.querySelector('.model-canvas-host canvas') && !document.querySelector('.model-stage-message')`);
    const mobile = await evaluate(
      cdp,
      `({ overflow: document.documentElement.scrollWidth > innerWidth, canvas: !!document.querySelector('.model-canvas-host canvas'), title: document.querySelector('.model-heading h1')?.textContent })`,
    );
    assert.equal(mobile.overflow, false);
    assert.equal(mobile.canvas, true);
    await screenshot(cdp, "model-lab-mobile.png");

    const errors = cdp.events
      .filter((event) => event.method === "Runtime.exceptionThrown" || (event.method === "Log.entryAdded" && event.params.entry.level === "error"))
      .map((event) => event.params);
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ initial, switched, mobile, consoleErrors: errors.length }, null, 2));
  } finally {
    cdp?.close();
    chrome.kill();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
