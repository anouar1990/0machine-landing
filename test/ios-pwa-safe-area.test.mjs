import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');

test('Admin PWA layout declares standalone manifest and viewportFit cover', () => {
  const layoutSrc = fs.readFileSync(path.join(ROOT, 'app/admin/layout.js'), 'utf8');
  assert.match(layoutSrc, /manifest:\s*"\/admin-manifest\.json(\?v=\d+)?"/);
  assert.match(layoutSrc, /statusBarStyle:\s*"black-translucent"/);
  assert.match(layoutSrc, /viewportFit:\s*"cover"/);
});

test('Admin Console applies iOS safe-area insets to top header, mobile drawer, workspace, and toast', () => {
  const pageSrc = fs.readFileSync(path.join(ROOT, 'app/admin/page.js'), 'utf8');
  assert.match(
    pageSrc,
    /<header[\s\S]*?paddingTop:\s*"env\(safe-area-inset-top, 0px\)"/
  );
  assert.match(
    pageSrc,
    /<aside[\s\S]*?paddingTop:\s*"env\(safe-area-inset-top, 0px\)"[\s\S]*?paddingBottom:\s*"env\(safe-area-inset-bottom, 0px\)"/
  );
  assert.match(
    pageSrc,
    /paddingBottom:\s*"env\(safe-area-inset-bottom, 0px\)"/
  );
  assert.match(
    pageSrc,
    /bottom:\s*"calc\(1\.5rem \+ env\(safe-area-inset-bottom, 0px\)\)"/
  );
  assert.match(pageSrc, /backdrop-blur-md/);
});

test('Shared fixed Navbar applies iOS safe-area top inset for standalone login/app views', () => {
  const navbarSrc = fs.readFileSync(path.join(ROOT, 'app/components/Navbar.js'), 'utf8');
  assert.match(
    navbarSrc,
    /<header[\s\S]*?paddingTop:\s*"env\(safe-area-inset-top, 0px\)"/
  );
});
