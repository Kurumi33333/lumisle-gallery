# Cloudflare Pages build and WebGL visual QA

## Why this exists
On 2026-10-09 commit `354183aff` took ~10 minutes to deploy even though `vite build` took 18.68 seconds. The previous `npm run build` also installed Chromium and ran six SwiftShader turning-page screenshots **before** publishing static files. Six frames alone took ~6m26s, and the test setup and hero screenshot added more time. During that time the Pages preview URL showed `Nothing is here yet`, which is expected before publication.

## New workflow
- `npm run build`: required unit tests, verified Poly Haven vase download and source GLB/codec preparation, then Vite. **No browser or screenshot step** in the Pages publishing critical path.
- `npm run qa:visual`: full local QA, first builds and then installs Chromium and runs the original `scripts/capture-preview.mjs`. Requires a system suitable for Playwright.
- `npm run qa:screenshot`: capture from an already-built `dist/`, assuming Playwright and Chromium are installed.
- `.github/workflows/visual-qa.yml`: on a visual PR to `experiment/phase2-bound-page-geometry`, perform the original 6-frame WebGL QA independently. Upload screenshots and diagnostics as GitHub Actions artifacts. Can also be manually dispatched.

## Scope and caveats
- **No change to scenes, assets, animations or the flip math.**
- A successful Cloudflare preview means static build + logic checks passed; it **does not imply that the separate render-level QA passed**. Require a green WebGL visual QA workflow before merging a visual PR.
- GitHub Actions screenshots use software WebGL and should not be interpreted as real-user GPU FPS measurements.
- Cloudflare's project build command performs an additional GLB conversion before `npm run build`; it is unchanged here.
- The screenshots are intentionally not embedded in every Pages deployment. Download them from GitHub Actions artifacts or run `npm run qa:visual` for a local `dist/` with those files.

This experiment is deliberately separated from the currently successful `10f532d9` preview. Verify the quick Pages deployment and the independent visual QA workflow before merging.
