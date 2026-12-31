// Offline render for phones that cannot start the live mesh in time.
// Requires the project dependencies, Chrome and FFmpeg with libvpx-vp9.
const { chromium } = require("playwright-core");
const { buildSync } = require("esbuild");
const { createServer } = require("node:http");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { randomUUID } = require("node:crypto");

async function render(browser, width, height, name) {
  const frames = 158,
    fps = 60;
  const ff = spawn(
    process.env.FFMPEG || "ffmpeg",
    [
      "-hide_banner",
      "-loglevel",
      "error",
      "-y",
      "-f",
      "rawvideo",
      "-pix_fmt",
      "rgba",
      "-s",
      width + "x" + height,
      "-r",
      "" + fps,
      "-i",
      "pipe:0",
      "-vf",
      "vflip",
      "-an",
      "-pix_fmt",
      "yuva420p",
      "-c:v",
      "libvpx-vp9",
      "-deadline",
      "realtime",
      "-cpu-used",
      "5",
      "-threads",
      "4",
      "-b:v",
      "0",
      "-crf",
      "19",
      "-auto-alt-ref",
      "0",
      "-tile-columns",
      "1",
      "-row-mt",
      "1",
      "public/sky/" + name + ".webm",
    ],
    { stdio: ["pipe", "ignore", "inherit"], windowsHide: true },
  );
  const closed = once(ff, "close");
  const page = await browser.newPage();
  const endpoint = "/" + randomUUID();
  let frame = 0;
  const source = buildSync({
    entryPoints: ["cloth.mjs"],
    write: false,
    bundle: true,
    minify: true,
  }).outputFiles[0].text;
  const script = `
   let next;
   self.requestAnimationFrame = f => { next=f };
   ${source}
   const canvas=new OffscreenCanvas(${width},${height});
   self.onmessage({data:{canvas,width:${width},height:${height}}});
   const gl=canvas.getContext('webgl2');
   const pixels=new Uint8Array(${width * height * 4});
   (async()=>{
     for(let i=0;i<${frames};i++){
       next(1000*i/${fps});
       gl.readPixels(0,0,${width},${height},gl.RGBA,gl.UNSIGNED_BYTE,pixels);
       if(!((await fetch("${endpoint}",{method:"POST",body:pixels})).ok))throw Error('Renderer failed');
     }
     self.postMessage('complete');
   })();`;
  const server = createServer((req, res) => {
    if (req.url === "/") {
      res.setHeader("Content-Type", "text/html");
      return res.end(
        '<!DOCTYPE html><script>const worker=new Worker("/cloth.js");worker.onmessage=e=>{document.title=e.data}</script>',
      );
    }
    if (req.url === "/cloth.js") {
      res.setHeader("Content-Type", "text/javascript");
      return res.end(script);
    }
    if (
      req.method !== "POST" ||
      req.url !== endpoint ||
      Number(req.headers["content-length"]) !== width * height * 4
    ) {
      res.statusCode = 404;
      return res.end();
    }
    req.pipe(ff.stdin, { end: false });
    req.on("end", () => {
      frame++;
      if (frame % 40 === 0) console.log(name, frame);
      res.end("ok");
    });
  });
  try {
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    await page.goto("http://127.0.0.1:" + server.address().port + "/");
    await page.waitForFunction(() => document.title === "complete", null, {
      timeout: 240000,
    });
    ff.stdin.end();
    const [exit] = await closed;
    if (exit !== 0 || frame !== frames)
      throw Error("Incomplete render " + frame);
    const poster = spawn(
      process.env.FFMPEG || "ffmpeg",
      [
        "-hide_banner",
        "-loglevel",
        "error",
        "-y",
        "-i",
        "public/sky/" + name + ".webm",
        "-frames:v",
        "1",
        "-quality",
        "95",
        "public/sky/" + name + ".webp",
      ],
      { windowsHide: true },
    );
    if ((await once(poster, "close"))[0] !== 0)
      throw Error("Missing first frame");
    console.log("Rendered " + name);
  } finally {
    server.close();
    if (ff.exitCode === null) ff.kill();
    await page.close();
  }
}
(async () => {
  const browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    await render(browser, 900, 1600, "silk-portrait");
    await render(browser, 1600, 1000, "silk-wide");
  } finally {
    await browser.close();
  }
})();
