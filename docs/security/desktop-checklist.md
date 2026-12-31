# Desktop app security checklist

The desktop app carries its own security model: a database key kept in the
operating system's keystore, a sandboxed window, an API that listens only on
the computer itself and, later, installers and updates. Each piece lives in
its own issue and pull request. This document walks through two known
references, Electron's security recommendations and the OWASP Top 10, and
says for each item whether the app covers it, where, and which issue covers
it when it doesn't yet.

It describes the desktop app only. The hosted web deployment has its own
fixes in the security epic, [#412].

Status is one of **Covered** (the code does it today), **Open** (an issue
will do it) or **Not applicable** (the app doesn't use the feature the item
is about).

## Electron's recommendations

| #   | Recommendation                                  | Status         | Where                                                                                                                                                        |
| --- | ----------------------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Only load secure content                        | Covered        | The window loads only the app's own API on `127.0.0.1`, which never leaves the computer; other sites open in the system browser (`window.ts`, [#466])        |
| 2   | No Node.js integration for remote content       | Covered        | `nodeIntegration`, `nodeIntegrationInSubFrames` and `nodeIntegrationInWorker` are off (`window.ts`, [#466]); the smoke test checks the running page ([#470]) |
| 3   | Context isolation                               | Covered        | `contextIsolation: true` (`window.ts`, [#466])                                                                                                               |
| 4   | Process sandboxing                              | Covered        | `sandbox: true` (`window.ts`, [#466])                                                                                                                        |
| 5   | Handle permission requests                      | Covered        | Only the microphone and clipboard writes, only for the app's own pages (`window-policy.ts`, [#466])                                                          |
| 6   | Don't disable `webSecurity`                     | Covered        | Set explicitly to `true` (`window.ts`, [#466])                                                                                                               |
| 7   | Define a Content Security Policy                | Covered        | The API sends the policy in the desktop deployment and the shell adds a floor to every response from the app's origin (`content-security-policy.ts`, `window-policy.ts`, [#483]): scripts only from the app, fonts, sounds and requests only to it, images from other sites only over `https`. The smoke test checks that an inline script doesn't run and that an image from another loopback port is refused. The window also blocks every request to another loopback address or port, whatever the scheme (`window-policy.ts`, [#478]) |
| 8   | Don't enable `allowRunningInsecureContent`      | Covered        | Never set, so it stays off                                                                                                                                   |
| 9   | Don't enable experimental features              | Covered        | Never set                                                                                                                                                    |
| 10  | Don't use `enableBlinkFeatures`                 | Covered        | Never set                                                                                                                                                    |
| 11  | `<webview>`: don't use `allowpopups`            | Not applicable | `<webview>` is turned off and attaching one is refused (`window.ts`, [#466])                                                                                 |
| 12  | `<webview>`: verify options and parameters      | Not applicable | Same as above                                                                                                                                                |
| 13  | Disable or limit navigation                     | Covered        | Navigations and redirects stay on the app's exact origin (`window.ts`, `window-policy.ts`, [#466])                                                           |
| 14  | Disable or limit new windows                    | Covered        | Every new window is refused; allowed links go to the system browser (`window.ts`, [#466])                                                                    |
| 15  | Don't use `openExternal` with untrusted content | Covered        | Only `https`, `http` and `mailto` links from another origin, handed over as the parsed link (`window-policy.ts`, [#466])                                     |
| 16  | Use a current version of Electron               | Open           | Electron 45 today; security alerts cover known vulnerabilities, and routine upgrades are proposed in [#472]                                                  |
| 17  | Validate the sender of IPC messages             | Covered        | Bridge handlers run only for the main frame at the API's current origin, and only the contract's operations exist (`register-host-bridge.ts`, [#484])        |
| 18  | Avoid `file://`, prefer a custom protocol       | Covered        | The client is served over HTTP from the API, and `file:` navigations are blocked without reaching the system ([#461], [#466])                                |
| 19  | Check which fuses to change                     | Open           | With packaging: turn off running as Node, `NODE_OPTIONS` and the inspector flags, and turn on archive integrity and loading the app only from it ([#409])    |
| 20  | Don't expose Electron APIs to untrusted content | Covered        | The preload exposes only the contract's operations, never `ipcRenderer`; only the main process and the preload entry may import Electron ([#469], [#484])    |

## OWASP Top 10

| Category                                       | Status  | Where                                                                                                                                                                                                                                                                                                                                                                                                       |
| ---------------------------------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A01 Broken Access Control                      | Open    | The API listens only on `127.0.0.1`, on a port the system assigns ([#461]), and refuses requests for any other host ([#397]). In the desktop deployment it serves no sign-in routes, sends API responses uncached, trusts no proxy and allows no cross-origin requests ([#397]). The shell opens the local session ([#477]) and places it in a window session that lives only in memory, and the window blocks every other loopback port ([#478]). Ownership checks on linked resources are [#417] |
| A02 Cryptographic Failures                     | Covered | The database is encrypted with SQLCipher (ADR-0034). Its key is created on first launch, protected by the keystore, and accepted on Linux only when the keyring really encrypted it ([#462]). The token secrets are derived from it with HKDF ([#467]). The recovery key is [#399]                                                                                                                          |
| A03 Injection                                  | Covered | The database key is checked as 64 hexadecimal characters before it reaches SQL, on both sides ([#462]). Links handed to the system are parsed and limited to three schemes ([#466]). Queries go through TypeORM's parameters                                                                                                                                                                                |
| A04 Insecure Design                            | Covered | The model is written down in ADR-0018 and ADR-0020, and the app fails closed: no keystore, an unanswered keystore, a missing key, a database that won't open and an API that doesn't start all stop the app with a reason ([#463])                                                                                                                                                                          |
| A05 Security Misconfiguration                  | Open    | The desktop deployment reads no `.env`, runs no development mode and contacts no mail server ([#467]). The shell sets no application menu, so the window has no menu bar and no shortcut opens the developer tools or reloads the page ([#629]). The database file is created readable only by its owner in [#471], and the fuses are [#409] |
| A06 Vulnerable and Outdated Components         | Open    | Vulnerable dependencies were updated in [#459]; routine Electron upgrades are proposed in [#472]                                                                                                                                                                                                                                                                                                            |
| A07 Identification and Authentication Failures | Open    | The desktop deployment serves no sign-in routes ([#397]). Its profile gets a local identity in [#476], and the shell opens its session in [#477] and places it in the window without writing it to disk ([#478]). Token secrets are unique to each database ([#467]). Sign-in attempts on the server are counted atomically in [#413]                                                                       |
| A08 Software and Data Integrity Failures       | Open    | Updates come only from this repository's releases and are checked before installing ([#411]); Windows signing is [#434]; an update and a rollback are rehearsed in [#438]; migrations run after a backup in [#400]                                                                                                                                                                                          |
| A09 Security Logging and Monitoring Failures   | Open    | Request bodies and sign-in codes leave the logs in [#419]                                                                                                                                                                                                                                                                                                                                                   |
| A10 Server-Side Request Forgery                | Open    | URL previews are fetched by the API and hardened in [#416]                                                                                                                                                                                                                                                                                                                                                  |

## Keeping it current

A pull request that changes one of these items updates its row in the same
change. The smoke test ([#470]) starts the app in every case it can end in
on Linux and Windows and checks the running window, so the covered window
items fail CI if they regress.

[#397]: https://github.com/ThiagoDelgado-D/EAP-Ecosystem/issues/397
[#399]: https://github.com/ThiagoDelgado-D/EAP-Ecosystem/issues/399
[#400]: https://github.com/ThiagoDelgado-D/EAP-Ecosystem/issues/400
[#409]: https://github.com/ThiagoDelgado-D/EAP-Ecosystem/issues/409
[#411]: https://github.com/ThiagoDelgado-D/EAP-Ecosystem/issues/411
[#412]: https://github.com/ThiagoDelgado-D/EAP-Ecosystem/issues/412
[#413]: https://github.com/ThiagoDelgado-D/EAP-Ecosystem/issues/413
[#416]: https://github.com/ThiagoDelgado-D/EAP-Ecosystem/issues/416
[#417]: https://github.com/ThiagoDelgado-D/EAP-Ecosystem/issues/417
[#419]: https://github.com/ThiagoDelgado-D/EAP-Ecosystem/issues/419
[#434]: https://github.com/ThiagoDelgado-D/EAP-Ecosystem/issues/434
[#438]: https://github.com/ThiagoDelgado-D/EAP-Ecosystem/issues/438
[#459]: https://github.com/ThiagoDelgado-D/EAP-Ecosystem/pull/459
[#461]: https://github.com/ThiagoDelgado-D/EAP-Ecosystem/pull/461
[#462]: https://github.com/ThiagoDelgado-D/EAP-Ecosystem/pull/462
[#463]: https://github.com/ThiagoDelgado-D/EAP-Ecosystem/pull/463
[#466]: https://github.com/ThiagoDelgado-D/EAP-Ecosystem/pull/466
[#467]: https://github.com/ThiagoDelgado-D/EAP-Ecosystem/pull/467
[#469]: https://github.com/ThiagoDelgado-D/EAP-Ecosystem/pull/469
[#470]: https://github.com/ThiagoDelgado-D/EAP-Ecosystem/pull/470
[#471]: https://github.com/ThiagoDelgado-D/EAP-Ecosystem/issues/471
[#472]: https://github.com/ThiagoDelgado-D/EAP-Ecosystem/issues/472
[#476]: https://github.com/ThiagoDelgado-D/EAP-Ecosystem/issues/476
[#477]: https://github.com/ThiagoDelgado-D/EAP-Ecosystem/issues/477
[#478]: https://github.com/ThiagoDelgado-D/EAP-Ecosystem/issues/478
[#483]: https://github.com/ThiagoDelgado-D/EAP-Ecosystem/issues/483
[#484]: https://github.com/ThiagoDelgado-D/EAP-Ecosystem/issues/484
[#629]: https://github.com/ThiagoDelgado-D/EAP-Ecosystem/pull/629
