// Fails when the development pages are in the production build. `build` runs it each time.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const marker = 'development-only-page';
const source = readFileSync('src/pages/dev/ComponentsPage.tsx', 'utf8');
if (!source.includes(marker)) {
  console.error(`The marker "${marker}" is missing in ComponentsPage.tsx, so nothing was checked.`);
  process.exit(1);
}
const files = readdirSync('dist', { recursive: true, withFileTypes: true }).filter((file) => file.isFile());
const found = files.filter((file) => {
  const text = readFileSync(join(file.parentPath, file.name), 'utf8');
  return text.includes(marker) || text.includes('/dev/components') || text.includes('/dev/data') || text.includes('Reset demo data');
});
if (found.length > 0) {
  console.error('The development pages are in the build:', found.map(({ name }) => name).join(', '));
  process.exit(1);
}
console.log(`Checked ${files.length} files: the development pages are not in the build.`);
