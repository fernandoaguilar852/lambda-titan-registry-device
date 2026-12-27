# Lambda Asistencia (TITAN) — pruebas locales

Control de **asistencia — MÓDULO 1** (entradas/salidas). Contrato
`contrato-lambdas-titan-attendance.yaml`. Multitenant. Requiere que la empresa
tenga el **Módulo 1 activo** (`useInputOutputs`) y el empleado `has_attendance_access`.

## 1. Requisitos
- DynamoDB Local (:8000) + tablas + seed (`infra/titan`).
- Lambda de **auth** corriendo (para el token de admin).
- `npm install`

## 2. Levantar
```bash
npm run local            # -> http://localhost:3000
PORT=3008 npm run local  # recomendado
```

## 3. Token
- `/register` y `/last/{employeeId}`: **token OPCIONAL** (flujo kiosco: el clienteId se
  resuelve desde el propio empleado). Con token de admin también funciona.
- `/records`, `/daily`, `/statistics`, `DELETE`: **token OBLIGATORIO** (clienteId del token).
```
POST http://localhost:3000/v1/titan/auth/login  { "email":"admin@demo.com", "password":"Admin1234" }
```

## 4. Endpoints
```
POST   /v1/titan/attendance/register                 # { employee_id, record_type, auth_method, location?, device_info?, notes? }
GET    /v1/titan/attendance/records                  # filtros: employee_id, date_from, date_to, record_type, page, limit
GET    /v1/titan/attendance/last/{employeeId}        # ultimo registro + suggested_next (entrada|salida)
GET    /v1/titan/attendance/daily/{employeeId}/{date}# registros del dia + total_hours (YYYY-MM-DD)
GET    /v1/titan/attendance/statistics               # date_from y date_to OBLIGATORIOS; employee_id opcional
DELETE /v1/titan/attendance/{recordId}               # solo admin (rolId=admin)
```

### Reglas
- `record_type`: `entrada` | `salida`. `auth_method`: `fingerprint` | `face_id` | `pin`.
- Empleados **externos**: `location.latitude` y `location.longitude` OBLIGATORIOS (los de planta no).
- Módulo 1 inactivo en la empresa -> 403. Empleado sin `has_attendance_access` -> 403.
- Empleado inexistente -> 404.
- **Horas**: se calculan emparejando `entrada`→`salida` (por día).
- **Estadísticas** (heurística documentada): tardanza = entrada a las **09:00** o después;
  salida temprana = salida antes de las **17:00** (hora UTC del timestamp).
  `punctuality_rate` = % de entradas puntuales. `average_hours_per_day` = horas / (empleado·día).

## Códigos esperados
- Registrar -> 201; resto OK -> 200.
- Token inválido -> 401 (y ausente en endpoints protegidos -> 401).
- Módulo inactivo / sin acceso / DELETE sin ser admin -> 403.
- Falta campo / enum inválido / externo sin GPS / fecha mal -> 400.
- Empleado/registro inexistente / día sin registros -> 404. Método no permitido -> 405.

## Datos del seed (empresa demo, `550e8400-…440000`, Módulo 1 activo)
- **Carlos Ramos** (planta) `990e8400-…440003` — doc 40123456. Tiene entrada 08:00 + salida 17:00 del 2026-07-07.
- **Marta Lima** (externo) `990e8400-…440013` — doc 50987654. Entrada 08:15 CON GPS.
- **Lucia Vega** (planta, SIN acceso asistencia) `990e8400-…440023` — sirve para probar el 403.
- Registro de Carlos para DELETE: `aa0e8400-…440004` (entrada) / `aa0e8400-…440014` (salida).
