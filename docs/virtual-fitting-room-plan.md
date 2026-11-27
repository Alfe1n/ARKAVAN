# Virtual Fitting Room planning status

Status: architecture proposal awaiting user approval. This repository contains the working version 3 Product Configurator. The fitting room has not been implemented.

## Audited baseline

Sites source commit: 31d3461d0f2a2be6fb0bf12f32193054b290b2bb.
Production: https://arkavan-studio.coatedvanilla3.chatgpt.site/#studio

- Static HTML/CSS/JavaScript storefront, Three.js 0.180.0, esbuild.
- Dedicated studio for Core Tee and District Hoodie, catalogue-backed colours, sizes and quantities.
- Core Tee GLB: 11,098 vertices, 19,760 triangles, 665,196 bytes.
- Hoodie GLB: 22,981 vertices, 41,824 triangles, 1,177,836 bytes.
- Both assets have one Cotton material, no skeleton and no morph targets.
- Current WebGL and CPU viewers independently normalize garment height to two units.
- Current CPU fallback supports the first mesh primitive and one material. It does not support a combined mannequin scene.
- Current generic upper-body chart uses flat chest widths 52/55/58/61 cm and lengths 67/69/71/73 cm. Product-specific measurement calibration is pending.

## Proposed architecture

- Extend the current studio with Photo, Product 3D and Virtual Try-On modes.
- Use an original smooth parametric full-body mannequin in a fixed mild A-pose.
- Use metres for body and garment geometry. Calibrate garment landmarks and dimensions instead of independently normalizing each object in Try-On.
- Map height to skeletal landmarks and segment lengths, weight to estimated volume, and optional actual chest, waist and shoulder values to local overrides.
- Keep body measurements in tab memory. Existing cart receives SKU, selected size and quantity.
- Reuse the GLBs with size grading and landmark-weighted deformation from original vertex positions. Preserve UVs and materials, recompute normals and bounds after deformation.
- Use limited torso/limb collision corrections. Surface unsupported profiles when corrections exceed calibration limits.
- Keep CPU Product 3D and photo fallback. Initial combined mannequin preview uses WebGL2.
- Derive recommendations from product charts, chest ease and fit preference. Distinguish estimated from measured inputs.
- Keep recommended size, preview size and purchase size explicit. Apply Recommended Size transfers the recommendation to the purchase selection.
- Label the preview as a visual estimate.

## Proposed milestones

1. Verify version 3 baseline, establish product charts and physical garment landmarks.
2. Implement and test body profiles and the recommendation engine independently of rendering.
3. Build the mannequin and validate both Core Tee colours and sizes S through XL.
4. Integrate body controls, recommendation application, manual selection and cart handoff.
5. Calibrate the hoodie and validate mobile controls, clipping, fallbacks, memory, performance and checkout.

## Acceptance and unresolved calibration

- The 175 cm / 55 kg example must use the same rules as other profiles. For a measured 92 cm chest and a proposed oversized target of 24 cm ease, L has nominal circumference 116 cm and becomes the recommended size. The height/weight-only estimate and ease policy require calibration.
- Compare dimensions at defined torso and shoulder-to-hem landmarks. Whole mesh bounds include sleeves and, for the hoodie, its hood.
- Validate S to XL to S reversibility, actual-measurement overrides, out-of-chart profiles, and size changes visible in the preview.
- Test colour, selected size and quantity through cart, reload and demo checkout.
- Validate all camera angles, keyboard, drag and pinch, abort/retry, WebGL loss and local processing of measurements.
- Proposed performance targets are 30 fps during orbit and p95 input-to-preview within 100 ms on documented test devices. They are not measured results.
- Product-specific hoodie dimensions, fit ease rules and supported body ranges remain provisional.
