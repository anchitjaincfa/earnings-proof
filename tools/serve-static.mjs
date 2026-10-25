import { createReadStream } from "node:fs";
import { access, readFile, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, resolve, sep } from "node:path";

const [rootArgument = "apps/web/out", portArgument = "4173"] =
  process.argv.slice(2);
const root = resolve(rootArgument);
const port = Number(portArgument);
const vercel = JSON.parse(await readFile("vercel.json", "utf8"));
if (
  !Array.isArray(vercel.headers) ||
  vercel.headers.length !== 1 ||
  vercel.headers[0]?.source !== "/(.*)"
) {
  throw new Error("STATIC_SERVER_HEADER_POLICY");
}
const securityHeaders = vercel.headers[0].headers ?? [];
const contentTypes = new Map([
  [".css", "text/css; charset=utf-8"],
  [".html", "text/html; charset=utf-8"],
  [".ico", "image/x-icon"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".map", "application/json; charset=utf-8"],
  [".png", "image/png"],
  [".svg", "image/svg+xml"],
  [".txt", "text/plain; charset=utf-8"],
  [".webp", "image/webp"],
  [".woff2", "font/woff2"],
]);

async function regularFile(path) {
  try {
    await access(path);
    return (await stat(path)).isFile();
  } catch {
    return false;
  }
}

async function targetFor(pathname) {
  const decoded = decodeURIComponent(pathname);
  const relative = decoded.replace(/^\/+/, "");
  const requested = resolve(root, relative);
  if (requested !== root && !requested.startsWith(root + sep)) return undefined;
  const candidates =
    decoded === "/"
      ? [resolve(root, "index.html")]
      : decoded.endsWith("/")
        ? [resolve(requested, "index.html")]
        : [
            requested,
            resolve(requested, "index.html"),
            resolve(root, relative + ".html"),
          ];
  for (const candidate of candidates) {
    if (await regularFile(candidate)) return candidate;
  }
  return undefined;
}

const server = createServer(async (request, response) => {
  for (const header of securityHeaders) {
    response.setHeader(header.key, header.value);
  }
  response.setHeader("Cache-Control", "no-store");
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.statusCode = 405;
    response.setHeader("Allow", "GET, HEAD");
    response.end("Method Not Allowed");
    return;
  }
  try {
    const url = new URL(request.url ?? "/", "http://127.0.0.1");
    let target = await targetFor(url.pathname);
    let status = 200;
    if (!target) {
      target = resolve(root, "404.html");
      status = 404;
    }
    response.statusCode = status;
    response.setHeader(
      "Content-Type",
      contentTypes.get(extname(target)) ?? "application/octet-stream",
    );
    if (request.method === "HEAD") {
      response.end();
      return;
    }
    createReadStream(target).on("error", () => {
      if (!response.headersSent) response.statusCode = 500;
      response.end("Static response failed");
    }).pipe(response);
  } catch {
    response.statusCode = 400;
    response.end("Bad Request");
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log("static boundary server: http://127.0.0.1:" + port);
});
