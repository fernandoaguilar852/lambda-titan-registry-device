/**
 * VehicleMapper.ts — Traduce VehicleRecordItemDTO -> VehicleRecordView (contrato).
 */
import { VehicleRecordItemDTO } from '../../repositories/dtos/VehicleDTO';
import { VehicleRecordView } from '../models/BiometricRegistryDomain';

export class VehicleMapper {
  static toView(item: VehicleRecordItemDTO): VehicleRecordView {
    return {
      id: item.id,
      plate: item.plate,
      record_type: item.record_type,
      timestamp: item.timestamp,
      vehicle_type: item.vehicle_type ?? null,
      plate_color: item.plate_color ?? null,
      photo_url: item.photo_url ?? null,
      plate_photo_url: item.plate_photo_url ?? null,
      device_sn: item.device_sn ?? null,
      created_by: item.created_by ?? null,
      is_registered: item.is_registered ?? false,
      owner_type: item.owner_type ?? null,
      owner_id: item.owner_id ?? null,
      notes: item.notes ?? null,
      created_at: item.created_at,
    };
  }

  static toViewList(items: VehicleRecordItemDTO[]): VehicleRecordView[] {
    return items.map((i) => this.toView(i));
  }
}
