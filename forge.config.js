module.exports = {
  packagerConfig: {
    // A distinct product name and bundle ID keep this application and
    // its default profile independent from the separate Dynasty Lab game.
    asar: true,
    appBundleId: 'io.github.markjrogers92.callsheet',
    icon: require('node:path').join(__dirname, 'desktop', 'call-sheet'),
    // Only the finished game, its licensed assets and the native shell
    // belong in the app. A local save, review note or source dump at the
    // project root must never slip into a release via a blacklist.
    ignore: require('./tools/verify-desktop-archive').desktopFilter(),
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
