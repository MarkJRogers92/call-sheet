module.exports = {
  packagerConfig: {
    // A distinct product name and bundle ID keep this application and
    // its default profile independent from the separate Dynasty Lab game.
    asar: true,
    appBundleId: 'io.github.markjrogers92.callsheet',
    icon: require('node:path').join(__dirname, 'desktop', 'call-sheet'),
    ignore: [
      /^\/(?:\.git|\.github|\.pages|\.blender-venv|docs|tests|tools|node_modules)(?:\/|$)/,
    ],
    // macOS will abort a modified Electron bundle whose inherited signature is
    // no longer valid. This local ad-hoc signature makes the Alpha launchable;
    // it is not an Apple Developer ID signature or notarization.
    osxSign: {
      identity: '-',
      identityValidation: false,
      optionsForFile: () => ({
        hardenedRuntime: false,
        timestamp: 'none',
      }),
    },
  },
  makers: [
    {
      name: '@electron-forge/maker-zip',
      platforms: ['darwin', 'win32'],
    },
  ],
};
