import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const mobile = (path: string) => readFileSync(resolve('../mobile', path), 'utf8');
const web = (path: string) => readFileSync(resolve(path), 'utf8');
const withoutComments = (code: string) =>
  code.replace(/\/\*\*[\s\S]*?\*\//g, '').replace(/^\/\/.*$/gm, '').replace(/\s+/g, ' ').trim();

test.each([
  'src/utils/formatPkr.ts',
  'src/utils/pakistanTime.ts',
  'src/utils/formatPhone.ts',
  'src/utils/validation.ts',
  'src/hooks/useRequest.ts',
  'src/types/result.ts',
  'src/types/pickup.ts',
])('%s has the same code as mobile', (path) => {
  expect(withoutComments(web(path))).toBe(withoutComments(mobile(path)));
});

test('every submission type of the web app is the same in mobile', () => {
  const all = withoutComments(mobile('src/types/submission.ts'));
  const declarations = withoutComments(web('src/types/submission.ts')).split(/(?=export )/);
  expect(declarations.length).toBeGreaterThan(8);
  for (const declaration of declarations) expect(all).toContain(declaration.trim());
});
