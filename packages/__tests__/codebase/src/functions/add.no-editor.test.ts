import { describe, expect, test, vi } from 'vite-plus/test';

import { add } from '../../../../codebase/src/functions/add';

vi.mock('edit-json-file', () => ({ default: () => undefined }));

describe('add without a JSON editor', () => {
  test('#01 => returns early', () => {
    expect(add({} as any, '.project.json', 'a')).toBeUndefined();
  });
});
