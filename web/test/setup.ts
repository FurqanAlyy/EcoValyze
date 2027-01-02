import '@testing-library/jest-dom';

import { setScreenWidth } from './screenWidth';

beforeEach(() => {
  setScreenWidth(1440);
  localStorage.clear();
  sessionStorage.clear();
});
