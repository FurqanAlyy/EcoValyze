import '@testing-library/jest-dom';

import { setScreenWidth } from './screenWidth';
import { setSaved } from './storage';

beforeEach(() => {
  setScreenWidth(1440);
  setSaved(undefined);
  sessionStorage.clear();
});
