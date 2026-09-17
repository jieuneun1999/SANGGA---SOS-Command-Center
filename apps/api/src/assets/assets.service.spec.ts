import { describe, expect, it, vi } from 'vitest';

import { AssetsService } from './assets.service.js';
import type { AssetsRepository } from './assets.types.js';

describe('AssetsService', () => {
  it('delegates authenticated read requests to the authoritative repository', async () => {
    const repository: AssetsRepository = {
      listTeams: vi.fn().mockResolvedValue([]),
      listResponders: vi.fn().mockResolvedValue([]),
      listVehicles: vi.fn().mockResolvedValue([]),
      listEvacuationCenters: vi.fn().mockResolvedValue([]),
      listHospitals: vi.fn().mockResolvedValue([]),
    };
    const service = new AssetsService(repository);

    await expect(service.listTeams({ statusCode: 'ACTIVE' })).resolves.toEqual([]);
    await expect(service.listResponders()).resolves.toEqual([]);
    await expect(service.listVehicles()).resolves.toEqual([]);
    await expect(service.listEvacuationCenters()).resolves.toEqual([]);
    await expect(service.listHospitals()).resolves.toEqual([]);
    expect(repository.listTeams).toHaveBeenCalledWith({ statusCode: 'ACTIVE' });
  });
});
