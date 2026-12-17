// Lets the dev server run behind a proxy that serves it under a path, as code-server's port preview does at
// /proxy/<port>/ (npm run dev:proxy, with SITE_BASE set to that path).
//
// That proxy drops the path before passing a request on, while the browser keeps it in the address bar, so:
//
// - Requests arriving without the base get it put back, for Astro's own base handling to take off again.
//   Requests through /absproxy/<port>/, which keep the path, pass through unchanged.
// - Astro and Vite write their dev-server URLs (/@vite/client, /@id/..., /@fs/..., /node_modules/...) into pages
//   and modules without the base, which in the browser would go to code-server's root. Responses get the base
//   put in front of them. Vite's own `base` can't do this: Astro's base handling runs first, and Vite's would
//   then refuse every request.
// - Vite's live reload websocket is opened at the base, and let through the same way.
//
// Only for `astro dev`, and only when the site has a base: a build never sees any of this.

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export default function proxyBase(base) {
  const bare = base.slice(0, -1);
  const withBase = (url) => (url && !url.startsWith(base) && url !== bare ? base + url.slice(1) : url);
  // src="/x" and href="/x" in pages, other than those already under the base and protocol-relative ones
  const pageUrl = new RegExp(`((?:src|href)=["'])/(?!/|${escape(base.slice(1))})`, "g");
  // The dev server's own paths, quoted or in url(), anywhere in a page, module or stylesheet
  const devUrl = /(["'`(])\/(@vite|@id|@fs|node_modules|src)\//g;
  const rewrite = (text, html) => (html ? text.replace(pageUrl, `$1${base}`) : text).replace(devUrl, `$1${base}$2/`);

  function rewriteBody(res) {
    const { write, end } = res;
    const chunks = [];
    const kind = () => {
      const type = String(res.getHeader("content-type") ?? "");
      if (type.includes("text/html")) return "html";
      if (/javascript|text\/css/.test(type)) return "code";
      return undefined;
    };
    res.write = function (chunk, ...rest) {
      if (!kind() || typeof chunk === "function") return write.call(this, chunk, ...rest);
      chunks.push(Buffer.from(chunk));
      return true;
    };
    res.end = function (chunk, ...rest) {
      const k = kind();
      if (!k) return end.call(this, chunk, ...rest);
      if (chunk && typeof chunk !== "function") chunks.push(Buffer.from(chunk));
      const body = rewrite(Buffer.concat(chunks).toString("utf8"), k === "html");
      if (!res.headersSent) res.setHeader("content-length", Buffer.byteLength(body));
      return end.call(this, body);
    };
  }

  return {
    name: "proxy-base",
    apply: "serve",
    // The live reload client opens its websocket at Vite's base joined with this path, so at the site's base
    config: () => (base === "/" ? {} : { server: { hmr: { path: base.slice(1) } } }),
    configureServer(server) {
      if (base === "/") return;
      server.httpServer?.prependListener("upgrade", (req) => {
        req.url = withBase(req.url);
      });
      // Astro puts its base handling at the front of the stack after every plugin's configureServer has run,
      // so this does the same, to come before it
      return () =>
        server.middlewares.stack.unshift({
          route: "",
          handle: (req, res, next) => {
            req.url = withBase(req.url);
            rewriteBody(res);
            next();
          },
        });
    },
  };
}
