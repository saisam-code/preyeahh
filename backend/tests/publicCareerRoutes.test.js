import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import publicCareerRoutes from "../routes/publicCareerRoutes.js";

test("public career wheel endpoint is anonymously readable and returns the shared catalog", async () => {
  const app = express();
  app.use("/api/public/careers", publicCareerRoutes);
  const server = app.listen(0);

  try {
    await new Promise((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });
    const { port } = server.address();
    const response = await fetch(`http://127.0.0.1:${port}/api/public/careers/wheel`);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.match(response.headers.get("cache-control"), /public/);
    assert.equal(body.data.length, 12);
    assert.equal(body.data[0].slug, "tech-eng");
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
