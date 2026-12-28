/**
 * BiometricRegistryDomain.ts — Vistas públicas (contrato, snake_case).
 */
import { BiometricDeviceType } from '../../repositories/dtos/BiometricDeviceDTO';

/** Dispositivo biometrico (ZKTeco, camara ANPR, etc). */
export interface DeviceView {
  sn: string;
  client_id: string;
  alias: string;
  device_type: BiometricDeviceType;
  location: string;
  is_active: boolean;
  last_seen_at: string | null;
  last_record_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DeviceListData {
  devices: DeviceView[];
}

/** Registro de entrada/salida de un VEHICULO: lo crea la camara ANPR
 * automaticamente, o una persona manualmente desde el portal (empresas sin
 * camara instalada). */
export interface VehicleRecordView {
  id: string;
  plate: string;
  record_type: string; // entrada | salida
  timestamp: string;
  vehicle_type: string | null;
  plate_color: string | null;
  photo_url: string | null;
  plate_photo_url: string | null;
  device_sn: string | null; // null si el registro fue manual (sin camara)
  created_by: string | null; // usuarioId de quien lo registro/edito manualmente
  // true si la placa estaba en el catalogo Titan-RegisteredVehicles al momento
  // del evento (foto del momento, no se recalcula despues).
  is_registered: boolean;
  owner_type: string | null; // 'employee' | 'unit', si is_registered=true
  owner_id: string | null;
  notes: string | null;
  created_at: string;
}

export interface VehicleListData {
  vehicles: VehicleRecordView[];
}
