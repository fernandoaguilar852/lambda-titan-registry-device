/**
 * BiometricDeviceDTO.ts — DTOs de Dispositivo Biometrico (tabla Titan-BiometricDevices).
 * Registro UNIFICADO de equipos que marcan por si solos (push HTTP, sin JWT):
 *  - 'fingerprint': terminal de huella (ej. ZKTeco SF300) via protocolo ADMS/iClock.
 *  - 'camera': camara ANPR de vehiculos (ej. Dahua ITC413) via su HTTP push propio.
 * El equipo se identifica con su SN (huella) o su device_id configurado (camara).
 * PK = SN/device_id (unico globalmente), SK = METADATA.
 * Una empresa puede tener VARIOS dispositivos de cualquier tipo; la plataforma
 * es multitenant, asi que cada fila guarda su propio client_id (GSI1 por empresa).
 */

export type BiometricDeviceType = 'fingerprint' | 'camera';

export interface CreateDeviceRequestDTO {
  sn: string; // numero de serie (huella) o id configurado en el equipo (camara)
  alias: string; // nombre visible, ej. "Recepcion piso 1" / "Entrada parqueadero"
  device_type: BiometricDeviceType;
  location?: string;
}

export interface UpdateDeviceRequestDTO {
  alias?: string;
  location?: string;
  is_active?: boolean;
}

export interface BiometricDeviceItemDTO {
  PK: string; // SN / device_id
  SK: 'METADATA';
  GSI1PK: string; // CLIENT#{clientId}
  GSI1SK: string; // DEVICE#{sn}
  sn: string;
  client_id: string;
  alias: string;
  device_type: BiometricDeviceType;
  location: string;
  is_active: boolean;
  last_seen_at: string | null; // ultimo handshake/evento recibido
  last_record_at: string | null; // ultima marcacion/evento aceptado
  created_at: string;
  updated_at: string;
  deleted_at?: string;
}
