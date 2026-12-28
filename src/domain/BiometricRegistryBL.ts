/**
 * BiometricRegistryBL.ts — Logica de negocio del Registro Biometrico.
 * Un unico registro de dispositivos ('fingerprint' | 'camera') y DOS canales de
 * ingesta independientes:
 *   1) ZKTeco (huella+teclado), protocolo ADMS/iClock -> crea entrada/salida de
 *      PERSONAL en Titan-AttendanceRecords (identifica al empleado por su PIN
 *      de 6 digitos, igual que identifyByPin en lambda-titan-attendance).
 *   2) Camara ANPR (ej. Dahua ITC413) -> crea entrada/salida de VEHICULOS en
 *      Titan-VehicleRecords (identifica por placa; sube la(s) foto(s) a S3).
 * Ambos canales SIN JWT: el equipo se identifica con su SN, pre-registrado en
 * Titan-BiometricDevices (multitenant: cada SN/device_id queda ligado a un
 * client_id). Excepciones inline (patron del molde).
 */
import { randomUUID } from 'node:crypto';
import { Keys, METADATA } from '../core/utils/Keys';
import { verifyPin } from '../core/security/Password';
import { uploadPhotoBuffer } from '../core/utils/S3Uploader';
import { parseVehicleEvent } from '../core/utils/VehicleEventParser';
import { IBiometricRegistryBL } from './IBiometricRegistryBL';
import { IBiometricDeviceRepository } from '../repositories/IBiometricDeviceRepository';
import { IEmployeeRepository } from '../repositories/IEmployeeRepository';
import { IAttendanceRepository } from '../repositories/IAttendanceRepository';
import { IClientRepository } from '../repositories/IClientRepository';
import { IBlacklistCheckRepository } from '../repositories/IBlacklistCheckRepository';
import { IVehicleRepository } from '../repositories/IVehicleRepository';
import { IRegisteredVehicleRepository } from '../repositories/IRegisteredVehicleRepository';
import {
  CreateDeviceRequestDTO,
  UpdateDeviceRequestDTO,
  BiometricDeviceItemDTO,
} from '../repositories/dtos/BiometricDeviceDTO';
import { AttendanceItemDTO } from '../repositories/dtos/AttendanceDTO';
import {
  VehicleRecordItemDTO,
  CreateVehicleManualRequestDTO,
  UpdateVehicleRequestDTO,
} from '../repositories/dtos/VehicleDTO';
import { DeviceView, VehicleRecordView } from './models/BiometricRegistryDomain';
import { DeviceMapper } from './mappers/DeviceMapper';
import { VehicleMapper } from './mappers/VehicleMapper';

export class ValidationError extends Error {
  constructor(message: string) { super(message); this.name = 'ValidationError'; }
}
export class NotFoundError extends Error {
  constructor(message: string) { super(message); this.name = 'NotFoundError'; }
}
export class ForbiddenError extends Error {
  constructor(message: string) { super(message); this.name = 'ForbiddenError'; }
}
export class ConflictError extends Error {
  constructor(message: string) { super(message); this.name = 'ConflictError'; }
}

// Ventana para considerar un evento como duplicado (reintentos del equipo).
const DEDUPE_WINDOW_MS = 90_000;
const RECORD_TYPES = ['entrada', 'salida'];

export class BiometricRegistryBL implements IBiometricRegistryBL {
  constructor(
    private readonly deviceRepo: IBiometricDeviceRepository,
    private readonly employeeRepo: IEmployeeRepository,
    private readonly attendanceRepo: IAttendanceRepository,
    private readonly clientRepo: IClientRepository,
    private readonly vehicleRepo: IVehicleRepository,
    private readonly blacklistRepo?: IBlacklistCheckRepository,
    private readonly registeredVehicleRepo?: IRegisteredVehicleRepository,
  ) {}

  // ── Dispositivos ──────────────────────────────────────────────────────────
  async createDevice(clientId: string, data: CreateDeviceRequestDTO): Promise<DeviceView> {
    this.require(data.sn, 'sn');
    this.require(data.alias, 'alias');
    this.require(data.device_type, 'device_type');
    if (!['fingerprint', 'camera'].includes(data.device_type)) {
      throw new ValidationError("device_type invalido (fingerprint | camera)");
    }
    const sn = data.sn.trim();
    const existing = await this.deviceRepo.getBySn(sn);
    if (existing) throw new ConflictError(`Ya existe un dispositivo con el SN/ID ${sn}`);

    const now = new Date().toISOString();
    const item: BiometricDeviceItemDTO = {
      PK: Keys.devicePK(sn),
      SK: METADATA,
      GSI1PK: Keys.deviceGSI1PK(clientId),
      GSI1SK: Keys.deviceGSI1SK(sn),
      sn,
      client_id: clientId,
      alias: data.alias.trim(),
      device_type: data.device_type,
      location: data.location?.trim() ?? '',
      is_active: true,
      last_seen_at: null,
      last_record_at: null,
      created_at: now,
      updated_at: now,
    };
    try {
      await this.deviceRepo.create(item);
    } catch (e: unknown) {
      if (e && (e as { name?: string }).name === 'ConditionalCheckFailedException') {
        throw new ConflictError(`Ya existe un dispositivo con el SN/ID ${sn}`);
      }
      throw e;
    }
    return DeviceMapper.toView(item);
  }

  async listDevices(clientId: string): Promise<DeviceView[]> {
    const items = await this.deviceRepo.listByClient(clientId);
    return DeviceMapper.toViewList(items.sort((a, b) => a.alias.localeCompare(b.alias)));
  }

  async getDeviceBySn(clientId: string, sn: string): Promise<DeviceView> {
    return DeviceMapper.toView(await this.mustGetDevice(clientId, sn));
  }

  async updateDevice(clientId: string, sn: string, data: UpdateDeviceRequestDTO): Promise<DeviceView> {
    const current = await this.mustGetDevice(clientId, sn);
    const merged: BiometricDeviceItemDTO = {
      ...current,
      alias: data.alias?.trim() || current.alias,
      location: data.location?.trim() ?? current.location,
      is_active: data.is_active ?? current.is_active,
      updated_at: new Date().toISOString(),
    };
    await this.deviceRepo.put(merged);
    return DeviceMapper.toView(merged);
  }

  async deleteDevice(clientId: string, sn: string): Promise<{ sn: string; deleted: boolean }> {
    await this.mustGetDevice(clientId, sn);
    await this.deviceRepo.softDelete(sn, new Date().toISOString());
    return { sn, deleted: true };
  }

  // ── Endpoint 1: ZKTeco (ADMS/iClock) — entrada/salida de PERSONAL ───────────
  async touchDevice(sn: string): Promise<void> {
    const device = await this.mustActiveDevice(sn);
    await this.deviceRepo.touch(device.sn, new Date().toISOString());
  }

  async ingestAttlog(sn: string, rawBody: string): Promise<{ accepted: number; skipped: number }> {
    const device = await this.mustActiveDevice(sn);
    const clientId = device.client_id;

    const client = await this.clientRepo.getById(clientId);
    const moduleActive = !!client && client.useInputOutputs;

    const lines = (rawBody ?? '').split('\n').map((l) => l.trim()).filter((l) => l.length > 0);
    let accepted = 0;
    let skipped = 0;

    if (lines.length > 0 && moduleActive) {
      // Se cargan los empleados UNA sola vez para todo el lote.
      const employees = await this.employeeRepo.listByClient(clientId);

      for (const line of lines) {
        const parts = line.split('\t');
        const pin = (parts[0] ?? '').trim();
        const rawTs = (parts[1] ?? '').trim();
        if (!pin || !rawTs) { skipped++; continue; }

        const matches = employees.filter((e) => e.is_active && !e.deleted_at && verifyPin(pin, e.pin_hash));
        if (matches.length !== 1) { skipped++; continue; } // no reconocido o ambiguo

        const emp = matches[0];
        if (!emp.has_attendance_access) { skipped++; continue; }
        if (this.blacklistRepo && (await this.blacklistRepo.isBlacklistedByDocument(clientId, emp.document_number))) {
          skipped++; continue;
        }

        const ts = this.deviceTimestampToIso(rawTs);
        if (await this.isDuplicateAttendance(clientId, emp.id, ts)) { skipped++; continue; }

        const last = await this.attendanceRepo.getLast(clientId, emp.id);
        const recordType = last && last.record_type === 'entrada' ? 'salida' : 'entrada';
        const now = new Date().toISOString();
        const id = randomUUID();
        const item: AttendanceItemDTO = {
          PK: Keys.attendancePK(clientId, emp.id),
          SK: Keys.attendanceSK(ts, id),
          GSI1PK: Keys.attendanceGSI1PK(clientId, ts.slice(0, 10)),
          GSI1SK: Keys.attendanceGSI1SK(ts),
          id,
          client_id: clientId,
          employee_id: emp.id,
          record_type: recordType,
          timestamp: ts,
          auth_method: 'device',
          notes: null,
          device_sn: sn,
          created_at: now,
        };
        await this.attendanceRepo.create(item);
        accepted++;
      }
    } else if (lines.length > 0) {
      skipped = lines.length; // Modulo 1 no activo para esta empresa
    }

    const now2 = new Date().toISOString();
    await this.deviceRepo.touch(sn, now2, accepted > 0 ? now2 : undefined);
    return { accepted, skipped };
  }

  // ── Endpoint 2: camara ANPR — entrada/salida de VEHICULOS ───────────────────
  async ingestVehicleEvent(sn: string, rawBody: Buffer, contentType: string): Promise<{ accepted: boolean; plate: string | null }> {
    const device = await this.mustActiveDevice(sn);
    const clientId = device.client_id;

    const parsed = await parseVehicleEvent(rawBody, contentType);
    const now = new Date().toISOString();
    if (!parsed.plate) {
      await this.deviceRepo.touch(sn, now);
      return { accepted: false, plate: null };
    }
    const plate = parsed.plate;

    if (await this.isDuplicateVehicle(clientId, plate, now)) {
      await this.deviceRepo.touch(sn, now);
      return { accepted: false, plate };
    }

    const last = await this.vehicleRepo.getLastByPlate(clientId, plate);
    const recordType = last && last.record_type === 'entrada' ? 'salida' : 'entrada';
    const id = randomUUID();

    // Las fotos son evidencia; si falla la subida, el registro igual se crea
    // (sin foto) en vez de perder la marcacion completa.
    let photoUrl: string | null = null;
    let platePhotoUrl: string | null = null;
    try {
      if (parsed.photos[0]) photoUrl = await uploadPhotoBuffer(clientId, `${id}.jpg`, parsed.photos[0]);
      if (parsed.photos[1]) platePhotoUrl = await uploadPhotoBuffer(clientId, `${id}-placa.jpg`, parsed.photos[1]);
    } catch (e) {
      console.error('Error subiendo foto de vehiculo a S3:', e);
    }

    const registered = await this.registeredVehicleRepo?.getByPlate(clientId, plate);

    const item: VehicleRecordItemDTO = {
      PK: Keys.vehiclePK(clientId, plate),
      SK: Keys.vehicleSK(now, id),
      GSI1PK: Keys.vehicleGSI1PK(clientId, now.slice(0, 10)),
      GSI1SK: Keys.vehicleGSI1SK(now),
      id,
      client_id: clientId,
      plate,
      record_type: recordType,
      timestamp: now,
      vehicle_type: parsed.vehicleType,
      plate_color: parsed.plateColor,
      photo_url: photoUrl,
      plate_photo_url: platePhotoUrl,
      device_sn: sn,
      created_by: null, // origen: camara (no una persona)
      is_registered: !!registered,
      owner_type: registered?.owner_type ?? null,
      owner_id: registered?.owner_id ?? null,
      notes: null,
      created_at: now,
    };
    await this.vehicleRepo.create(item);
    await this.deviceRepo.touch(sn, now, now);
    return { accepted: true, plate };
  }

  async listVehicles(clientId: string): Promise<VehicleRecordView[]> {
    const items = await this.vehicleRepo.listByClient(clientId);
    items.sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1)); // recientes primero
    return VehicleMapper.toViewList(items);
  }

  // ── CRUD manual de vehiculos (empresas sin camara ANPR instalada) ───────────
  /** Registra manualmente la entrada/salida de un vehiculo desde el portal (sin
   * camara): lo hace una persona con permiso vehiculos:crear. */
  async registerVehicleManual(clientId: string, data: CreateVehicleManualRequestDTO, createdBy: string): Promise<VehicleRecordView> {
    this.require(data.plate, 'plate');
    const plate = data.plate.trim().toUpperCase().replace(/\s+/g, '');
    if (data.record_type && !RECORD_TYPES.includes(data.record_type)) {
      throw new ValidationError(`record_type invalido: ${data.record_type} (entrada | salida)`);
    }

    const last = await this.vehicleRepo.getLastByPlate(clientId, plate);
    const recordType = data.record_type && RECORD_TYPES.includes(data.record_type)
      ? data.record_type
      : (last && last.record_type === 'entrada' ? 'salida' : 'entrada');

    const now = new Date().toISOString();
    const id = randomUUID();
    const registered = await this.registeredVehicleRepo?.getByPlate(clientId, plate);
    const item: VehicleRecordItemDTO = {
      PK: Keys.vehiclePK(clientId, plate),
      SK: Keys.vehicleSK(now, id),
      GSI1PK: Keys.vehicleGSI1PK(clientId, now.slice(0, 10)),
      GSI1SK: Keys.vehicleGSI1SK(now),
      id,
      client_id: clientId,
      plate,
      record_type: recordType,
      timestamp: now,
      vehicle_type: data.vehicle_type?.trim() || last?.vehicle_type || null,
      plate_color: last?.plate_color ?? null,
      photo_url: null,
      plate_photo_url: null,
      device_sn: null, // sin camara: registro manual
      created_by: createdBy,
      is_registered: !!registered,
      owner_type: registered?.owner_type ?? null,
      owner_id: registered?.owner_id ?? null,
      notes: data.notes?.trim() || null,
      created_at: now,
    };
    await this.vehicleRepo.create(item);
    return VehicleMapper.toView(item);
  }

  async updateVehicle(clientId: string, recordId: string, data: UpdateVehicleRequestDTO): Promise<VehicleRecordView> {
    const current = await this.mustGetVehicle(clientId, recordId);
    if (data.record_type && !RECORD_TYPES.includes(data.record_type)) {
      throw new ValidationError(`record_type invalido: ${data.record_type} (entrada | salida)`);
    }
    const merged: VehicleRecordItemDTO = {
      ...current,
      vehicle_type: data.vehicle_type?.trim() ?? current.vehicle_type,
      plate_color: data.plate_color?.trim() ?? current.plate_color,
      record_type: data.record_type ?? current.record_type,
      notes: data.notes?.trim() ?? current.notes,
    };
    await this.vehicleRepo.put(merged);
    return VehicleMapper.toView(merged);
  }

  async deleteVehicle(clientId: string, recordId: string): Promise<{ id: string; deleted: boolean }> {
    const current = await this.mustGetVehicle(clientId, recordId);
    await this.vehicleRepo.deleteByKey(current.PK, current.SK);
    return { id: recordId, deleted: true };
  }

  private async mustGetVehicle(clientId: string, recordId: string): Promise<VehicleRecordItemDTO> {
    if (!recordId || recordId.trim().length === 0) throw new ValidationError('El id del registro es requerido');
    const item = await this.vehicleRepo.findById(clientId, recordId);
    if (!item) throw new NotFoundError(`Registro de vehiculo ${recordId} no encontrado`);
    return item;
  }

  // --------------------------------------------------------------------------
  /** Convierte "YYYY-MM-DD HH:mm:ss" (hora LOCAL del equipo, sin zona) a ISO,
   * asumiendo America/Bogota (UTC-5, sin horario de verano). */
  private deviceTimestampToIso(raw: string): string {
    const m = raw.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})/);
    if (!m) return new Date().toISOString();
    const d = new Date(`${m[1]}T${m[2]}-05:00`);
    return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
  }

  /** true si ya existe una marcacion de este empleado a menos de 90s del ts
   * dado (el equipo reintenta el push si falla la red y puede duplicar el punch). */
  private async isDuplicateAttendance(clientId: string, employeeId: string, ts: string): Promise<boolean> {
    const target = new Date(ts).getTime();
    const items = await this.attendanceRepo.listByEmployee(clientId, employeeId);
    return items.some((r) => Math.abs(new Date(r.timestamp).getTime() - target) < DEDUPE_WINDOW_MS);
  }

  private async isDuplicateVehicle(clientId: string, plate: string, ts: string): Promise<boolean> {
    const target = new Date(ts).getTime();
    const items = await this.vehicleRepo.listByPlate(clientId, plate);
    return items.some((r) => Math.abs(new Date(r.timestamp).getTime() - target) < DEDUPE_WINDOW_MS);
  }

  private async mustActiveDevice(sn: string): Promise<BiometricDeviceItemDTO> {
    const device = await this.deviceRepo.getBySn(sn);
    if (!device) throw new ForbiddenError(`Dispositivo ${sn} no registrado`);
    if (!device.is_active) throw new ForbiddenError(`Dispositivo ${sn} desactivado`);
    return device;
  }

  private async mustGetDevice(clientId: string, sn: string): Promise<BiometricDeviceItemDTO> {
    const device = await this.deviceRepo.getBySn(sn);
    if (!device || device.client_id !== clientId) throw new NotFoundError(`Dispositivo ${sn} no encontrado`);
    return device;
  }

  private require(value: string | undefined, field: string): void {
    if (!value || value.trim().length === 0) throw new ValidationError(`El campo ${field} es requerido`);
  }
}
