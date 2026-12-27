/**
 * Constantes de la Lambda de Registro Biométrico.
 */
export enum HttpStatus {
  OK = 200,
  CREATED = 201,
  BAD_REQUEST = 400,
  UNAUTHORIZED = 401,
  FORBIDDEN = 403,
  NOT_FOUND = 404,
  CONFLICT = 409,
  INTERNAL_SERVER_ERROR = 500,
}

export enum ALLOWED_HEADERS_VALUES {
  CONTENT_TYPE = 'application/json',
  ALLOWED_HEADERS = '*',
  ALLOW_ORIGIN = '*',
  ALLOWED_METHODS = 'POST,GET,PUT,DELETE,OPTIONS',
}

// ===========================
// SENTENCIAS DYNAMODB
// ===========================
export const QUERIES = {
  // EmployeeRepository (solo lectura, para identificar por PIN)
  EMPLOYEE_LIST_BY_CLIENT_FILTER: 'begins_with(PK, :pfx) AND SK = :sk AND attribute_not_exists(deleted_at)',
  // AttendanceRepository (escribe entrada/salida de personal)
  ATTENDANCE_CREATE_CONDITION: 'attribute_not_exists(SK)',
  ATTENDANCE_BY_EMPLOYEE_KEY: 'PK = :pk AND begins_with(SK, :sk)',
  // BiometricDeviceRepository
  DEVICE_CREATE_CONDITION: 'attribute_not_exists(PK)',
  DEVICE_LIST_BY_CLIENT_FILTER: 'GSI1PK = :gsi1pk',
  // VehicleRepository
  VEHICLE_CREATE_CONDITION: 'attribute_not_exists(SK)',
  VEHICLE_BY_PLATE_KEY: 'PK = :pk AND begins_with(SK, :sk)',
  VEHICLE_LIST_BY_CLIENT_FILTER: 'begins_with(PK, :pfx) AND begins_with(SK, :sk)',
} as const;

export const INDEXES = {
  // GSI1: 'GSI1',
} as const;

// Permisos del CRUD de Dispositivos y de Vehiculos (RBAC Módulo x Acción).
export const DEVICE_PERMS = {
  VER: 'dispositivos:ver',
  CREAR: 'dispositivos:crear',
  EDITAR: 'dispositivos:editar',
  ELIMINAR: 'dispositivos:eliminar',
} as const;

export const VEHICLE_PERMS = {
  VER: 'vehiculos:ver',
  CREAR: 'vehiculos:crear',
  EDITAR: 'vehiculos:editar',
  ELIMINAR: 'vehiculos:eliminar',
} as const;
