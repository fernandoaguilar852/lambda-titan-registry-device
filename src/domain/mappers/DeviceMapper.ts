/**
 * DeviceMapper.ts — Traduce BiometricDeviceItemDTO -> DeviceView (contrato).
 */
import { BiometricDeviceItemDTO } from '../../repositories/dtos/BiometricDeviceDTO';
import { DeviceView } from '../models/BiometricRegistryDomain';

export class DeviceMapper {
  static toView(item: BiometricDeviceItemDTO): DeviceView {
    return {
      sn: item.sn,
      client_id: item.client_id,
      alias: item.alias,
      device_type: item.device_type,
      location: item.location ?? '',
      is_active: item.is_active,
      last_seen_at: item.last_seen_at ?? null,
      last_record_at: item.last_record_at ?? null,
      created_at: item.created_at,
      updated_at: item.updated_at,
    };
  }

  static toViewList(items: BiometricDeviceItemDTO[]): DeviceView[] {
    return items.map((i) => this.toView(i));
  }
}
