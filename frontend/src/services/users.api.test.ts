import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from './api';
import { fetchUsers } from './users.api';

vi.mock('./api', () => ({
  api: { get: vi.fn() },
}));

const getMock = vi.mocked(api.get);

describe('users.api', () => {
  beforeEach(() => {
    getMock.mockReset();
  });

  it('sends all user filters as query parameters', async () => {
    getMock.mockResolvedValue({ data: [] } as never);

    await fetchUsers({
      search: 'ana',
      role: 'SELLER',
      branchId: 'branch-1',
      active: false,
    });

    expect(getMock).toHaveBeenCalledWith(
      '/users?search=ana&role=SELLER&branchId=branch-1&active=false'
    );
  });
});
