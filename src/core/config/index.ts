/**
 * config/index.ts — Configuración de la Lambda de Registro Biométrico.
 * Ingesta de dispositivos (ZKTeco por ADMS/iClock, cámaras ANPR por HTTP push)
 * + CRUD del registro de dispositivos. Escribe en Titan-AttendanceRecords
 * (personal) y Titan-VehicleRecords (vehículos); lee Titan-Employees,
 * Titan-Clients y Titan-Blacklist (mismas reglas de negocio que asistencia).
 */
const dynamoEndpoint = process.env.DYNAMODB_ENDPOINT ?? '';

const config = {
  region: process.env.AWS_REGION ?? 'us-east-1',
  dynamoEndpoint,
  isLocal: (): boolean => dynamoEndpoint.length > 0,
  tables: {
    attendance: process.env.DYNAMODB_TABLE_ATTENDANCE ?? 'Titan-AttendanceRecords-dev',
    employees: process.env.DYNAMODB_TABLE_EMPLOYEES ?? 'Titan-Employees-dev',
    clients: process.env.DYNAMODB_TABLE_CLIENTS ?? 'Titan-Clients-dev',
    blacklist: process.env.DYNAMODB_TABLE_BLACKLIST ?? 'Titan-Blacklist-dev',
    biometricDevices: process.env.DYNAMODB_TABLE_BIOMETRIC_DEVICES ?? 'Titan-BiometricDevices-dev',
    vehicleRecords: process.env.DYNAMODB_TABLE_VEHICLE_RECORDS ?? 'Titan-VehicleRecords-dev',
    // Solo lectura: catalogo de pertenencia de vehiculos (lambda-titan-unidades-vehiculos),
    // para marcar el evento de la camara como Registrado o Visitante.
    registeredVehicles: process.env.DYNAMODB_TABLE_REGISTERED_VEHICLES ?? 'Titan-RegisteredVehicles-dev',
  },
  jwtSecret: process.env.JWT_SECRET ?? 'titanllavesecret2026**tokenauth',
  // Bucket para fotos (foto del vehiculo, recorte de la placa). Keys bajo
  // titan/clientes/{clientId}/{registroId}*.jpg (multitenant, por empresa).
  s3BucketMedia: process.env.S3_BUCKET_MEDIA ?? 'titan-dev-hidrasoft',
};

export default config;
