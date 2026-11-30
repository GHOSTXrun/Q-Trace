Q-Trace Public Frontend

Console                 index.html
Chain & build details   chain/index.html
Prompt library          prompts/index.html
Documentation           docs/index.html

The default console uses public website data captured at 2026-11-30T06:00:28+00:00.
It preserves the activity and records visible at capture time. Open any
build on the Chain page to inspect its full contents.

Double-click index.html to browse the archive offline.
For a local HTTP preview, run "python -m http.server 8000" in this folder.
Open http://localhost:8000/ in your browser. For GitHub Pages, put all
files and folders alongside index.html in the Pages publishing directory.
A build step is unnecessary.

To connect the console to the original public feed, open index.html?live=1
over HTTP(S). This optional mode depends on the original service. The
Chain, Prompts and Docs pages always use the archived content.

Source: https://q-chain.dev/
These are browser-delivered pages and client bundles with path and
data-loading adaptations. The original model worker, database server,
and chain infrastructure are outside the frontend.
