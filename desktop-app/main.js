const path = require("path");
const { app, BrowserWindow, shell, Menu, session } = require("electron");

const APP_URL = "https://next-flix-omega.vercel.app";

// Safe external domains allowed to open in the user's default browser (e.g. Share & Trailers)
const ALLOWED_EXTERNAL_PREFIXES = [
  "https://wa.me/",
  "mailto:",
  "https://www.youtube.com/",
  "https://youtube.com/",
  "https://youtu.be/",
  "https://github.com/Yunus-Ansari",
];

// Ad scripts loaded by third-party players. One of them covers the video with a fake
// "Confirm you're not a robot" QR code. Keep in step with AdBlocker.kt in the Android apps.
const AD_HOSTS = ["bablahsigns.cyou", "subpartproudly.com"];
// The ad network changes domains often but keeps this address shape: /r6b35757043b58/154554
const AD_SCRIPT_PATH = /^\/r[A-Za-z0-9]{10,16}\/\d{5,7}$/;

function isAdRequest(rawUrl) {
  try {
    const { hostname, pathname } = new URL(rawUrl);
    return (
      AD_HOSTS.some((host) => hostname === host || hostname.endsWith(`.${host}`)) ||
      AD_SCRIPT_PATH.test(pathname)
    );
  } catch {
    return false;
  }
}

function blockAds() {
  session.defaultSession.webRequest.onBeforeRequest(
    { urls: ["https://*/*", "http://*/*"] },
    (details, callback) => {
      callback({
        cancel: details.resourceType !== "mainFrame" && isAdRequest(details.url),
      });
    }
  );
}

function isNextFlixOrigin(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return parsed.hostname === "next-flix-omega.vercel.app";
  } catch {
    return false;
  }
}

function isAllowedExternal(rawUrl) {
  return ALLOWED_EXTERNAL_PREFIXES.some((prefix) => rawUrl.startsWith(prefix));
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 380,
    minHeight: 600,
    title: "NextFlix",
    icon: path.join(__dirname, "icon.png"),
    backgroundColor: "#0a0a0f",
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });

  // Hide default Electron menu bar for a clean streaming app feel
  Menu.setApplicationMenu(null);

  // Block ad pop-ups from video embeds while allowing Share / Trailer links externally
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedExternal(url)) {
      shell.openExternal(url);
      return { action: "deny" };
    }
    if (isNextFlixOrigin(url)) {
      win.loadURL(url);
    }
    return { action: "deny" };
  });

  // Block top-level ad redirects away from NextFlix
  win.webContents.on("will-navigate", (event, url) => {
    if (isNextFlixOrigin(url)) return;
    event.preventDefault();
    if (isAllowedExternal(url)) {
      shell.openExternal(url);
    }
  });

  // Show a clean offline retry page if Vercel cannot be reached
  win.webContents.on("did-fail-load", (_event, errorCode, _desc, _url, isMainFrame) => {
    if (!isMainFrame || errorCode === -3) return;
    const offlineHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <title>NextFlix — Offline</title>
        <style>
          body { margin:0; min-height:100vh; display:flex; align-items:center; justify-content:center;
                 background:#0a0a0f; color:#f5f5f7; font-family:system-ui,-apple-system,sans-serif; text-align:center; padding:24px; }
          .card { max-width:380px; background:#161620; border:1px solid rgba(255,255,255,0.08); border-radius:24px; padding:32px; }
          h1 { margin:0 0 8px; font-size:22px; }
          p { margin:0 0 20px; color:#9ca3af; font-size:14px; line-height:1.5; }
          button { background:#f43f5e; color:#fff; border:none; border-radius:14px; padding:12px 24px; font-weight:700; cursor:pointer; font-size:14px; }
        </style>
      </head>
      <body>
        <div class="card">
          <h1>Unable to connect to NextFlix</h1>
          <p>Check your internet connection and try again.</p>
          <button onclick="location.href='${APP_URL}'">Retry</button>
        </div>
      </body>
      </html>`;
    win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(offlineHtml)}`);
  });

  win.loadURL(APP_URL);
}

app.whenReady().then(() => {
  app.userAgentFallback = `${app.userAgentFallback} NextFlixDesktop/${app.getVersion()}`;
  blockAds();
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
