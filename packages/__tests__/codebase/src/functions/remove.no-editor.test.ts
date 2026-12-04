import { describe, expect, test, vi } from 'vite-plus/test';

import { remove } from '../../../../codebase/src/functions/remove';

vi.mock('edit-json-file', () => ({ default: () => undefined }));

describe('remove without a JSON editor', () => {
  test('#01 => returns early', () => {
    expect(remove({} as any, '.project.json', 'a')).toBeUndefined();
  });
});
