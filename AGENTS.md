# AI Camera Pro

- The app is the Expo mobile app in `expo/`; there is no web app or backend. Why: the product is a native Android camera.
- Keep the layers apart: screens in `expo/app`, UI parts in `expo/components`, and logic in `expo/lib/{camera,processing,ai,gallery,export}`. Screens ask for photo improvement only through `lib/ai/enhancer.ts`. Why: a neural engine or a native module can replace one layer without touching the others.
- Image processing changes real pixels in `lib/processing/engine.ts` (Skia offscreen surfaces + SkSL in `shaders.ts`); measurements and size planning stay pure in `analysis.ts` and `plan.ts`, covered by `bun test lib`. Why: no mode may be a label only.
- Every Skia image and surface is disposed when its stage ends; output size goes through `planOutput`. Why: 4 GB phones.
- Code that touches files, the media library or sharing has a `.web.ts` twin for Quick view. Why: those native modules do not exist in the browser.
- A feature that is not implemented is listed in `app/about.tsx` and `README.md`, never shown as working.
