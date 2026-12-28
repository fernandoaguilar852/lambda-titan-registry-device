/**
 * Keys.ts — Llaves de las tablas que usa la Lambda de Registro Biométrico.
 *   Empleado:    PK = CLIENT#{cid}#EMPLOYEE#{eid}, SK = METADATA (solo lectura)
 *   Asistencia:  PK = CLIENT#{cid}#EMPLOYEE#{eid}, SK = ATTENDANCE#{ts}#{id}
 *                GSI1PK = CLIENT#{cid}#DATE#{date}, GSI1SK = ATTENDANCE#{ts}
 *                (misma tabla/llaves que lambda-titan-attendance: el ZKTeco
 *                 escribe ahí los registros de entrada/salida de personal)
 *   Dispositivo: PK = SN (o id del dispositivo), SK = METADATA
 *                GSI1PK = CLIENT#{cid}, GSI1SK = DEVICE#{sn} (listar por empresa)
 *   Vehículo:    PK = CLIENT#{cid}#VEHICLE#{placa}, SK = RECORD#{ts}#{id}
 *                GSI1PK = CLIENT#{cid}#DATE#{date}, GSI1SK = RECORD#{ts}
 */
export const METADATA = 'METADATA';

export const Keys = {
  clientPK: (cid: string): string => `CLIENT#${cid}`,
  employeePK: (cid: string, employeeId: string): string => `CLIENT#${cid}#EMPLOYEE#${employeeId}`,
  employeePrefix: (cid: string): string => `CLIENT#${cid}#EMPLOYEE#`,

  attendancePK: (cid: string, employeeId: string): string => `CLIENT#${cid}#EMPLOYEE#${employeeId}`,
  attendancePrefix: (): string => 'ATTENDANCE#',
  attendanceSK: (ts: string, id: string): string => `ATTENDANCE#${ts}#${id}`,
  attendanceGSI1PK: (cid: string, date: string): string => `CLIENT#${cid}#DATE#${date}`,
  attendanceGSI1SK: (ts: string): string => `ATTENDANCE#${ts}`,

  devicePK: (sn: string): string => sn,
  deviceGSI1PK: (cid: string): string => `CLIENT#${cid}`,
  deviceGSI1SK: (sn: string): string => `DEVICE#${sn}`,

  vehiclePK: (cid: string, plate: string): string => `CLIENT#${cid}#VEHICLE#${plate}`,
  vehiclePrefix: (cid: string): string => `CLIENT#${cid}#VEHICLE#`,
  vehicleSK: (ts: string, id: string): string => `RECORD#${ts}#${id}`,
  vehicleRecordPrefix: (): string => 'RECORD#',
  vehicleGSI1PK: (cid: string, date: string): string => `CLIENT#${cid}#DATE#${date}`,
  vehicleGSI1SK: (ts: string): string => `RECORD#${ts}`,

  // Titan-RegisteredVehicles (solo lectura, misma llave que en
  // lambda-titan-unidades-vehiculos): PK = CLIENT#{cid}#REGVEHICLE#{placa}, SK = METADATA.
  regVehiclePK: (cid: string, plate: string): string => `CLIENT#${cid}#REGVEHICLE#${plate}`,
};
