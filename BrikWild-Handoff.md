# BrikWild website handoff
DylNET Softwares · 16 December 2026 · Rev8.16a Electrical

## Publish on GitHub Pages
1. Back up the current main branch of DylNETGroup/BrikWild. Open a branch for the update.
2. Merge the enclosed docs/ into the repository root. Keep docs/brikwild-legal/, CNAME and any unrelated files. Never delete the old directory or replace the repository. The legal pages were absent from the supplied ZIP.
3. Review the diff and merge. Keep Pages configured for main and /docs. Check the Pages workflow and https://dylnetgroup.github.io/BrikWild/ after deployment.
4. If something breaks, revert the website commit and check the next Pages deployment. No database migration or build step is required.

## Maintain the site
Open docs/index.html locally or run python3 -m http.server 8000 inside docs. All six HTML files are editable source. Update shared navigation, icon links, footer and release messaging consistently. CSS and interaction logic live in docs/site-assets/site.css and site.js. Keep photos.js first in the script order.

- index.html uses five manually selected scenes. Edit slides in photos.js, the initial scene and the counter in index.html together.
- gallery.html holds 36 buttons. Each data-id matches the zero-based photos.js caption and the files N.webp and tN.webp. Retain both sizes. The asset map lists the original captures. More images require updating the displayed totals and filter labels.
- features.html covers Survival, Creative, skills, crafting, companions, farming, exploration and engineering. The 20 component notes and six projects come from VoxelGameMenu.GuidePages.cs. The handle models a single fixed line with values 15, 14 and 13. It does not execute Unity.
- world.html preserves the earlier Rev8.12c catalogue snapshot. Recount definitions against a release build before updating its figures. Layout counts describe possible designs. They do not guarantee spawns.
- requirements.html holds provisional system targets and #downloads. When official builds are approved, remove hidden from #download-links, insert verified store links and replace the availability text. Review all Q1 2027 references, requirements, free/ad-free plans and alpha warnings with the developer.
- about.html retains the developer story. Check legal policy placeholders and licensing before public launch. The private preview uses absolute GitHub Pages policy URLs. The enclosed Pages build keeps relative links.
- bw-icon.webp is the supplied BW Fantasy Landscape Icon. Rename the file and update every icon link if a future replacement stays cached. The original logo and illustrated cards are promotional art. Gameplay images are locally compressed WebP copies. No Unity package, game binaries, analytics or external screenshot services are required.

## Release checks
Static checks covered local destinations, anchors, image decoding and script syntax. A simulated DOM exercised carousel navigation, gallery filtering, image navigation, closing and handle state. Browser rendering and Unity gameplay were not verified.

Before launch, test narrow phones and wide desktops. Check the menu, text wrapping, favicon, keyboard focus, arrow keys and Escape in the gallery, all six engineering projects and the lamp toggle. Confirm the three existing legal destinations on the live domain. Test Windows, Linux and Android claims against real builds.
