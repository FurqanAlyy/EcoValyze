/** Loaded only in development, so a production build does not contain the screen. */
export default __DEV__
  ? // A static import would put the screen in every build.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    (require('@/dev/TestOptionsScreen') as typeof import('@/dev/TestOptionsScreen'))
      .TestOptionsScreen
  : () => null;
