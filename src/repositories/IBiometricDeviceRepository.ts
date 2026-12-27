import { BiometricDeviceItemDTO } from './dtos/BiometricDeviceDTO';

export interface IBiometricDeviceRepository {
  getBySn(sn: string): Promise<BiometricDeviceItemDTO | null>;
  listByClient(clientId: string): Promise<BiometricDeviceItemDTO[]>;
  create(item: BiometricDeviceItemDTO): Promise<void>;
  put(item: BiometricDeviceItemDTO): Promise<void>;
  softDelete(sn: string, deletedAt: string): Promise<void>;
  /** Marca el ultimo contacto (handshake) y, opcionalmente, la ultima marcacion aceptada. */
  touch(sn: string, seenAt: string, recordAt?: string): Promise<void>;
}
