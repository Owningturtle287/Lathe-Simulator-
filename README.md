# M300 Workshop

A navigable manual-lathe simulator based on the photographed 2021 Harrison M300, shop Lathe 6, serial WF0282. The model includes the shaped bed ways, carriage and compound, chuck guard, Newall DP700, Dorian toolpost, tailstock, apron, rear motor, and front electrical controls. The left parts table supplies round stock and stores finished work. The right drawer supplies cutting tools, a drill chuck, live center, steady rest, and alternate chuck.

## Install on Android

1. Open [Build M300 Workshop](https://github.com/Owningturtle287/Lathe-Simulator-/actions/workflows/build-workshop.yml) while signed in to GitHub.
2. Open a successful run and download **M300-Workshop-Android.apk** under Artifacts.
3. Open the downloaded APK on an Android device. Android may prompt you to permit your browser or file manager to install the app.

The APK is signed with the build's debug key and bundles the complete workshop for offline use. It requires Android 8 or newer with a current, WebGL 2-capable Android System WebView. This artifact is a sideload build.

The **M300-Workshop-Web** artifact contains the same app. Serve its contents over HTTPS to open it in a browser or add it to the Home Screen on iPhone or Android. It caches the simulator after the first successful load. If GitHub Pages is enabled with GitHub Actions as its source, the workflow also publishes this web build.

## Make a part

1. Use **Parts table** to select material, diameter, and length. Mount the stock, or unload the existing cut workpiece first.
2. Use **Tool drawer** to fit the tool and any tailstock attachment. Switch to **Cutting** for a close view.
3. On **Machine**, select a geared speed and spindle direction. Use **Handwheels** to jog the tool with the cross-slide and carriage, or engage a mechanically driven feed. Both conventional handwheel movement and numeric target positions are available.
4. Set the thread pitch and half nut on **Setup**. The inch dial arms engagement at a listed mark when one is available. The half nut remains engaged across a normal spindle stop so the carriage can return in reverse.
5. Store the finished workpiece at the parts table. The simulator keeps the dimensions and geometry locally. The export button saves an STL in millimeters.

Drag to orbit, two-finger drag or right-drag to pan, and pinch or scroll to zoom. Open **Views** to choose a camera preset. W/A/S/D move the view. Arrow keys control the two main axes and Space stops the machine when focus is on the canvas or the page background.

Machine, Handwheels, and Setup open compact panels above the bottom bar. Select a section within the panel, tap the active tab to close it, or press Escape. When the physical DP700 is out of view or too small to read, open **Readout** in the top right to see the live X and Z values.

Tap a handwheel direction for 0.0002 in of slide travel in inch mode or 0.005 mm in metric mode. Hold it for continuous travel at the selected hold speed. X shows twice the radial motion in diameter mode. Machine → Cutting load shows the measured diameter at the tool. The workpiece mesh and STL retain fine cuts. Small chips are scaled for visibility.

## Simulation scope

- The model uses the photographed speed plate, inch lead-screw labeling, feed ranges, and gearbox codes. A fixed-step simulation drives spindle and slide movement. Workpiece profiles support turning, facing, short tapers, grooving, parting, drilling, boring, and helical external threads.
- The 40-inch between-centers setting is the initial travel limit. Setup also includes the 25-inch factory travel limit. The photos do not establish which bed length the photographed unit had.
- Scene proportions and internal mechanics are modeled from photos and documentation. Material behavior and load are estimates. Stock is represented with sampled radial sections, and the chuck models use concentric clamping. Individual jaw setup, measurement runout, tool wear, and force prediction are outside this build.
- The simulator illustrates manual-lathe operation. Use qualified hands-on instruction before operating physical machinery.

Machine behavior was checked against the [Harrison M300 control and parts manual](https://www.harrisonlathe.com/documents/harrison-m300-lathe-operations-and-parts-manual-12-speed-gear-head-13-x-40-28525hlnkrf.pdf#page=24) and the [Newall DP700 manual](https://www.sensata.com/sites/default/files/a/sensata-dp700-digital-readout-systems-manual.pdf).

## Development

Use Node.js 22. Run `npm ci` and `npm run dev`. Use `npm test` for the simulator tests and `npm run build` followed by `npm run test:browser` for desktop and phone browser tests after installing Playwright Chromium.

With JDK 17, Gradle 8.9, and Android SDK 35 installed, build the web app first and run `gradle -p android :app:assembleDebug`. The Android activity serves the bundled web files locally through WebViewAssetLoader.
