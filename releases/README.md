# Older Android versions

Earlier NextFlix APKs, kept so a bad release can be undone. The current one is `public/downloads/NextFlix.apk`.

| Version | File | SHA-256 |
| --- | --- | --- |
| 1.3.0 | `NextFlix-1.3.0.apk` | `ed85ae2479dbe79b298b3890fdd8ec62ea725c14ba1e0fc9ae3c0d353ce002a6` |
| 1.2.0 | `NextFlix-1.2.0.apk` | `4e86f437f2d0bf49dc35c73c9bf1be39d25a5b4081442e2f13da678025541f6c` |
| 1.1.0 | `NextFlix-1.1.0.apk` | `fec13b9c5a18d6f22a91316e605b9eb374576dde7fed28532d6f1cef6cabf213` |

## Going back to an older version

1. Copy the older APK over `public/downloads/NextFlix.apk`.
2. Set the Android version and size in `src/components/AppDownloadPrompt.tsx` to match it.
3. Push to `main`. Vercel updates the website and GitHub Actions updates the release download.

Android won't install an older version over a newer one, so anyone on the newer version has to uninstall it first. 1.1.0 was also signed with a different key from 1.2.0, so moving between those two needs an uninstall in either direction.
