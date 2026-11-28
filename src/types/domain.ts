// Contrato exacto del dominio ganadero y del backend de Google Apps Script

export type GanaderiaId = 'george' | 'klas';

export type Sexo = 'Macho' | 'Hembra';

export type Procedencia = 'Nacimiento' | 'Compra' | 'Existente';

export type EstadoGanado = 'Actual' | 'Gestante' | 'En engorde' | 'Vendido' | 'Muerto';

export const ESTADOS_EXISTENTES: readonly EstadoGanado[] = [
  'Actual',
  'Gestante',
  'En engorde',
] as const;

export const TODOS_LOS_ESTADOS: readonly EstadoGanado[] = [
  'Actual',
  'Gestante',
  'En engorde',
  'Vendido',
  'Muerto',
] as const;

export const PROCEDENCIAS: readonly Procedencia[] = [
  'Nacimiento',
  'Compra',
  'Existente',
] as const;

export interface Ganaderia {
  id: GanaderiaId;
  nombre: string;
}

export const GANADERIAS_FIJAS: readonly Ganaderia[] = [
  { id: 'george', nombre: 'George' },
  { id: 'klas', nombre: 'Klas Rempel' },
] as const;

export interface Ganado {
  id: string;
  ganaderiaId: GanaderiaId;
  caravana: string;
  sexo: Sexo;
  fechaNacimiento: string; // YYYY-MM-DD
  fechaAproximada: boolean;
  madreId: string; // UUID o '' si desconocida
  padreId: string; // UUID o ''
  procedencia: Procedencia;
  fechaIngreso: string; // YYYY-MM-DD
  estado: EstadoGanado;
  version: number;
  eliminado: boolean;
  actualizado: string;
  // Campos locales de proyección (nunca enviados al backend)
  _pending?: boolean;
  _projected?: boolean;
}

export interface Pesaje {
  id: string;
  ganaderiaId: GanaderiaId;
  animalId: string;
  fecha: string; // YYYY-MM-DD
  peso: number;
  observacion: string;
  version: number;
  eliminado: boolean;
  actualizado: string;
  _pending?: boolean;
  _projected?: boolean;
}

export interface Observacion {
  id: string;
  ganaderiaId: GanaderiaId;
  animalId: string;
  fecha: string; // YYYY-MM-DD
  texto: string;
  version: number;
  eliminado: boolean;
  actualizado: string;
  _pending?: boolean;
  _projected?: boolean;
}

export interface Movimiento {
  id: string;
  ganaderiaId: GanaderiaId;
  animalId: string;
  fecha: string; // YYYY-MM-DD
  tipo: string;
  estadoAnterior: string;
  estadoNuevo: string;
  observacion: string;
  version: number;
  eliminado: boolean;
  actualizado: string;
  _pending?: boolean;
  _projected?: boolean;
}

export interface Configuracion {
  clave: string;
  valor: string;
}

export interface SnapshotData {
  Ganaderias: Ganaderia[];
  Ganado: Ganado[];
  Pesajes: Pesaje[];
  Observaciones: Observacion[];
  Movimientos: Movimiento[];
  Configuracion: Configuracion[];
}

export type WritableTable = 'Ganado' | 'Pesajes' | 'Observaciones' | 'Movimientos';
export type OperationKind = 'create' | 'update' | 'delete';

export interface OperationPayload {
  id: string; // UUID único de la operación (distinto a recordId)
  recordId: string; // UUID del registro afectado
  ganaderiaId: GanaderiaId;
  table: WritableTable;
  kind: OperationKind;
  baseVersion?: number;
  data: Record<string, unknown>;
}

export type BackendErrorCode =
  | 'UNAUTHORIZED'
  | 'VALIDATION'
  | 'SERVER'
  | 'CONFLICT'
  | 'REUSE'
  | 'DUPLICATE'
  | 'LINKS'
  | 'NETWORK';

export interface BackendError {
  code: BackendErrorCode;
  message: string;
  details?: unknown;
}

export interface BackendChange {
  table: WritableTable | 'Ganaderias' | 'Configuracion';
  row: Record<string, unknown>;
}

export interface ApplySuccessData {
  record: Record<string, unknown>;
  changes: BackendChange[];
}

export type BackendResponse<T> =
  | { ok: true; data: T }
  | { ok: false; error: BackendError };

export interface HealthResponse {
  ok: boolean;
  service?: string;
  error?: BackendError;
}

export interface LinksDetails {
  token: string;
  crias?: number;
  pesajes?: number;
  observaciones?: number;
  movimientos?: number;
  [key: string]: unknown;
}

export type PendingOpStatus = 'pending' | 'in_flight' | 'conflict' | 'failed';

export interface PendingOperation {
  id: string; // UUID de operación (inmutable una vez enviada)
  recordId: string;
  ganaderiaId: GanaderiaId;
  table: WritableTable;
  kind: OperationKind;
  baseVersion?: number;
  data: Record<string, unknown>;
  summary: string; // Descripción humana corta para el panel de sincronización
  createdAt: string; // ISO timestamp técnico
  operationalDate: string; // YYYY-MM-DD
  status: PendingOpStatus;
  attempts: number;
  nextRetryAt?: number; // epoch ms
  lastErrorCode?: BackendErrorCode;
  lastErrorMessage?: string;
  conflictDetails?: unknown;
}

export type ConnectionState =
  | 'online'
  | 'offline'
  | 'syncing'
  | 'error';

export interface SyncStatusSnapshot {
  connectionState: ConnectionState;
  browserOnline: boolean;
  backendReachable: boolean;
  backendMessage: string | null;
  isSyncing: boolean;
  pendingCount: number;
  conflictCount: number;
  lastSyncAt: string | null;
  storagePersisted: boolean | null;
}

export interface GanaderiaStats {
  totalExistente: number;
  machos: number;
  hembras: number;
  gestantes: number;
  enEngorde: number;
  nacimientosAnio: number;
  comprasAnio: number;
  ventasAnio: number;
  muertesAnio: number;
  anio: number;
}

export interface DerivedGanaderiaView {
  ganaderiaId: GanaderiaId;
  ganado: Ganado[]; // Incluye vendidos y muertos, excluye eliminados
  pesajes: Pesaje[]; // Excluye eliminados
  observaciones: Observacion[]; // Excluye eliminados
  movimientos: Movimiento[]; // Excluye eliminados
  stats: GanaderiaStats;
  pendingRecordIds: Set<string>;
}

export type ActiveTab = 'inicio' | 'ganado' | 'registros' | 'reportes' | 'ajustes';

export type EdadFilter =
  | 'todos'
  | 'ternero' // < 12 meses
  | 'joven' // 12 - 24 meses
  | 'adulto'; // >= 24 meses

export interface GanadoFilters {
  busqueda: string;
  alcance: 'existentes' | 'vendidos' | 'muertos' | 'todos';
  sexo: 'todos' | Sexo;
  estado: 'todos' | EstadoGanado;
  edad: EdadFilter;
  procedencia: 'todos' | Procedencia;
  soloConObservaciones: boolean;
  filtroPesajes: 'todos' | 'con' | 'sin';
}

export const DEFAULT_GANADO_FILTERS: GanadoFilters = {
  busqueda: '',
  alcance: 'existentes',
  sexo: 'todos',
  estado: 'todos',
  edad: 'todos',
  procedencia: 'todos',
  soloConObservaciones: false,
  filtroPesajes: 'todos',
};

export type TipoRegistro =
  | 'Nacimiento'
  | 'Compra'
  | 'Existente'
  | 'Pesaje'
  | 'Observación'
  | 'Venta'
  | 'Muerte'
  | 'Cambio de estado';

export interface RegistroUnificado {
  id: string;
  sourceTable: WritableTable;
  sourceId: string;
  animalId: string;
  caravana: string;
  sexo?: Sexo;
  estadoAnimal?: EstadoGanado;
  fecha: string; // YYYY-MM-DD
  tipo: TipoRegistro;
  detalle: string;
  observacion: string;
  pending: boolean;
  projected: boolean;
  sortKey: string;
}

export interface RegistrosFilters {
  fechaDesde: string;
  fechaHasta: string;
  tipo: 'todos' | TipoRegistro;
  caravana: string;
  sexo: 'todos' | Sexo;
  estado: 'todos' | EstadoGanado;
  soloConObservaciones: boolean;
  sortBy: 'recientes' | 'antiguos' | 'caravana_asc' | 'caravana_desc';
}

export const DEFAULT_REGISTROS_FILTERS: RegistrosFilters = {
  fechaDesde: '',
  fechaHasta: '',
  tipo: 'todos',
  caravana: '',
  sexo: 'todos',
  estado: 'todos',
  soloConObservaciones: false,
  sortBy: 'recientes',
};

export type ReportType =
  | 'inventario'
  | 'nacimientos'
  | 'compras'
  | 'ventas'
  | 'muertes'
  | 'pesajes'
  | 'ganancia'
  | 'observaciones'
  | 'reproduccion';
