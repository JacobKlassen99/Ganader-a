// Exportación e importación de datos en formato Excel (.xlsx) mediante ExcelJS (carga diferida)

import type ExcelJS from 'exceljs';
import type {
  DerivedGanaderiaView,
  EstadoGanado,
  GanaderiaId,
  Ganado,
  Procedencia,
  Sexo,
} from '../types/domain';
import { getTodayLaPaz, isValidYmd, normalizeDateYmd } from './dates';
import {
  getGanaderiaNombre,
  normalizeCaravana,
  parseSpanishNumber,
} from './format';

async function loadExcelJS(): Promise<typeof ExcelJS> {
  const mod = await import('exceljs');
  return (mod.default ?? mod) as typeof ExcelJS;
}

async function downloadWorkbook(wb: ExcelJS.Workbook, fileName: string): Promise<void> {
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function addJsonSheet(
  wb: ExcelJS.Workbook,
  sheetName: string,
  headers: string[],
  rows: Record<string, string | number>[]
): void {
  const safeName = sheetName.slice(0, 31).replace(/[\\/?*[\]:]/g, '') || 'Hoja';
  const ws = wb.addWorksheet(safeName);
  ws.addRow(headers);
  const headerRow = ws.getRow(1);
  headerRow.font = { bold: true };

  for (const row of rows) {
    ws.addRow(headers.map((h) => row[h] ?? ''));
  }

  headers.forEach((h, idx) => {
    const col = ws.getColumn(idx + 1);
    col.width = Math.max(14, h.length + 4);
    if (h.toLowerCase().includes('caravana')) {
      col.numFmt = '@';
    }
  });
}

export async function exportGanaderiaWorkbook(view: DerivedGanaderiaView): Promise<void> {
  const Excel = await loadExcelJS();
  const wb = new Excel.Workbook();
  const byId = new Map(view.ganado.map((a) => [a.id, a]));

  const ganadoRows = view.ganado.map((a) => ({
    Caravana: a.caravana,
    Sexo: a.sexo,
    FechaNacimiento: a.fechaNacimiento,
    FechaAproximada: a.fechaAproximada ? 'Sí' : 'No',
    MadreCaravana: a.madreId ? byId.get(a.madreId)?.caravana || '' : 'Desconocida',
    PadreCaravana: a.padreId ? byId.get(a.padreId)?.caravana || '' : '',
    Procedencia: a.procedencia,
    FechaIngreso: a.fechaIngreso,
    Estado: a.estado,
    ID: a.id,
  }));

  const pesajesRows = view.pesajes.map((p) => ({
    Caravana: byId.get(p.animalId)?.caravana || '',
    Fecha: p.fecha,
    PesoKg: p.peso,
    Observacion: p.observacion,
    ID: p.id,
  }));

  const obsRows = view.observaciones.map((o) => ({
    Caravana: byId.get(o.animalId)?.caravana || '',
    Fecha: o.fecha,
    Observacion: o.texto,
    ID: o.id,
  }));

  const movRows = view.movimientos.map((m) => ({
    Caravana: byId.get(m.animalId)?.caravana || '',
    Fecha: m.fecha,
    Tipo: m.tipo,
    EstadoAnterior: m.estadoAnterior,
    EstadoNuevo: m.estadoNuevo,
    Observacion: m.observacion,
    ID: m.id,
  }));

  addJsonSheet(
    wb,
    'Ganado',
    [
      'Caravana',
      'Sexo',
      'FechaNacimiento',
      'FechaAproximada',
      'MadreCaravana',
      'PadreCaravana',
      'Procedencia',
      'FechaIngreso',
      'Estado',
      'ID',
    ],
    ganadoRows
  );
  addJsonSheet(wb, 'Pesajes', ['Caravana', 'Fecha', 'PesoKg', 'Observacion', 'ID'], pesajesRows);
  addJsonSheet(wb, 'Observaciones', ['Caravana', 'Fecha', 'Observacion', 'ID'], obsRows);
  addJsonSheet(
    wb,
    'Movimientos',
    ['Caravana', 'Fecha', 'Tipo', 'EstadoAnterior', 'EstadoNuevo', 'Observacion', 'ID'],
    movRows
  );

  const nombre = getGanaderiaNombre(view.ganaderiaId).replace(/\s+/g, '_');
  const fecha = getTodayLaPaz();
  await downloadWorkbook(wb, `Ganaderia_${nombre}_${fecha}.xlsx`);
}

export async function exportReportToExcel(
  sheetName: string,
  filePrefix: string,
  ganaderiaId: GanaderiaId,
  rows: Record<string, string | number>[]
): Promise<void> {
  const Excel = await loadExcelJS();
  const wb = new Excel.Workbook();
  const headers = rows.length > 0 ? Object.keys(rows[0]) : ['SinDatos'];
  addJsonSheet(wb, sheetName, headers, rows);
  const nombre = getGanaderiaNombre(ganaderiaId).replace(/\s+/g, '_');
  const fecha = getTodayLaPaz();
  await downloadWorkbook(wb, `${filePrefix}_${nombre}_${fecha}.xlsx`);
}

export async function downloadImportTemplate(): Promise<void> {
  const Excel = await loadExcelJS();
  const wb = new Excel.Workbook();
  const headers = [
    'Caravana',
    'Sexo',
    'FechaNacimiento',
    'FechaAproximada',
    'MadreCaravana',
    'PadreCaravana',
    'PesoNacimiento',
    'Procedencia',
    'FechaIngreso',
    'Estado',
    'Observacion',
  ];
  const sampleRows: Record<string, string | number>[] = [
    {
      Caravana: '001',
      Sexo: 'Hembra',
      FechaNacimiento: '2024-03-15',
      FechaAproximada: 'No',
      MadreCaravana: 'Desconocida',
      PadreCaravana: '',
      PesoNacimiento: '',
      Procedencia: 'Existente',
      FechaIngreso: getTodayLaPaz(),
      Estado: 'Actual',
      Observacion: '',
    },
    {
      Caravana: '002',
      Sexo: 'Macho',
      FechaNacimiento: '2026-08-10',
      FechaAproximada: 'No',
      MadreCaravana: '001',
      PadreCaravana: '',
      PesoNacimiento: '34,5',
      Procedencia: 'Nacimiento',
      FechaIngreso: '2026-08-10',
      Estado: 'Actual',
      Observacion: 'Buen desarrollo al nacer',
    },
  ];
  addJsonSheet(wb, 'Plantilla_Ganado', headers, sampleRows);
  await downloadWorkbook(wb, 'Plantilla_Importacion_Ganado.xlsx');
}

export interface ParsedImportRow {
  rowNumber: number;
  uuid: string;
  caravana: string;
  sexo: Sexo;
  fechaNacimiento: string;
  fechaAproximada: boolean;
  madreCaravana: string;
  madreId: string;
  padreCaravana: string;
  padreId: string;
  pesoNacimiento: number | null;
  procedencia: Procedencia;
  fechaIngreso: string;
  estado: EstadoGanado;
  observacion: string;
  reuseCaravana: boolean;
  warnings: string[];
  errors: string[];
}

export interface ImportValidationResult {
  rows: ParsedImportRow[];
  validRows: ParsedImportRow[];
  invalidRows: ParsedImportRow[];
  orderedValidRows: ParsedImportRow[];
}

function normalizeCellValue(val: ExcelJS.CellValue): unknown {
  if (val === null || val === undefined) return '';
  if (val instanceof Date) return val;
  if (typeof val === 'object') {
    if ('text' in val && typeof val.text === 'string') return val.text;
    if ('result' in val && val.result !== undefined) return val.result;
    if ('richText' in val && Array.isArray(val.richText)) {
      return val.richText.map((part) => part.text).join('');
    }
    return '';
  }
  return val;
}

function getCol(raw: Record<string, unknown>, aliases: string[]): unknown {
  const keys = Object.keys(raw);
  for (const alias of aliases) {
    const found = keys.find(
      (k) =>
        k
          .trim()
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '') === alias
    );
    if (found !== undefined) return raw[found];
  }
  return '';
}

export async function parseAndValidateExcelImport(
  file: File,
  existingHerd: Ganado[]
): Promise<ImportValidationResult> {
  const buffer = await file.arrayBuffer();
  const Excel = await loadExcelJS();
  const wb = new Excel.Workbook();
  await wb.xlsx.load(buffer);

  const ws = wb.worksheets[0];
  if (!ws || ws.rowCount < 2) {
    return { rows: [], validRows: [], invalidRows: [], orderedValidRows: [] };
  }

  const headerRow = ws.getRow(1);
  const headers: string[] = [];
  headerRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
    headers[colNumber] = String(normalizeCellValue(cell.value) ?? '').trim();
  });

  const rawRows: { rowNumber: number; record: Record<string, unknown> }[] = [];
  ws.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (rowNumber === 1) return;
    const record: Record<string, unknown> = {};
    let hasAnyValue = false;
    row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      const header = headers[colNumber];
      if (!header) return;
      const val = normalizeCellValue(cell.value);
      if (val !== '' && val !== null && val !== undefined) hasAnyValue = true;
      record[header] = val;
    });
    if (hasAnyValue) {
      rawRows.push({ rowNumber, record });
    }
  });

  const existingActiveByCaravana = new Map<string, Ganado>();
  const existingInactiveByCaravana = new Map<string, Ganado>();
  const existingAllByCaravana = new Map<string, Ganado>();

  for (const a of existingHerd) {
    if (a.eliminado) continue;
    existingAllByCaravana.set(a.caravana, a);
    if (a.estado === 'Vendido' || a.estado === 'Muerto') {
      existingInactiveByCaravana.set(a.caravana, a);
    } else {
      existingActiveByCaravana.set(a.caravana, a);
    }
  }

  const parsed: ParsedImportRow[] = rawRows.map(({ rowNumber, record: raw }) => {
    const errors: string[] = [];
    const warnings: string[] = [];

    const caravana = normalizeCaravana(getCol(raw, ['caravana', 'numero de caravana', 'arete']));
    if (!caravana) {
      errors.push('Falta número de caravana.');
    }

    const sexoRaw = String(getCol(raw, ['sexo']) ?? '').trim().toLowerCase();
    let sexo: Sexo = 'Hembra';
    if (sexoRaw === 'macho' || sexoRaw === 'm') {
      sexo = 'Macho';
    } else if (sexoRaw === 'hembra' || sexoRaw === 'h') {
      sexo = 'Hembra';
    } else {
      errors.push('Sexo inválido (usar Macho o Hembra).');
    }

    const fechaNacimiento = normalizeDateYmd(
      getCol(raw, ['fechanacimiento', 'fecha de nacimiento', 'fecha nacimiento', 'nacimiento'])
    );
    if (!fechaNacimiento || !isValidYmd(fechaNacimiento)) {
      errors.push(
        'Fecha de nacimiento obligatoria o con formato inválido (YYYY-MM-DD o DD/MM/YYYY).'
      );
    }

    const aproxRaw = String(
      getCol(raw, ['fechaaproximada', 'fecha aproximada', 'aproximada']) ?? ''
    )
      .trim()
      .toLowerCase();
    const fechaAproximada = ['si', 'sí', 'true', '1', 'x'].includes(aproxRaw);

    const madreRaw = normalizeCaravana(getCol(raw, ['madrecaravana', 'madre']));
    const padreRaw = normalizeCaravana(getCol(raw, ['padrecaravana', 'padre']));

    const pesoRaw = getCol(raw, ['pesonacimiento', 'peso al nacimiento', 'peso nacimiento']);
    let pesoNacimiento: number | null = null;
    if (pesoRaw !== '' && pesoRaw !== null && pesoRaw !== undefined) {
      const p = parseSpanishNumber(String(pesoRaw));
      if (p === null || p <= 0) {
        errors.push('Peso al nacimiento debe ser mayor a 0.');
      } else {
        pesoNacimiento = p;
      }
    }

    const procRaw = String(getCol(raw, ['procedencia']) ?? '').trim().toLowerCase();
    let procedencia: Procedencia = 'Existente';
    if (!procRaw || procRaw === 'existente') procedencia = 'Existente';
    else if (procRaw === 'nacimiento') procedencia = 'Nacimiento';
    else if (procRaw === 'compra') procedencia = 'Compra';
    else errors.push('Procedencia inválida (Nacimiento, Compra o Existente).');

    const fechaIngRaw = normalizeDateYmd(
      getCol(raw, ['fechaingreso', 'fecha de ingreso', 'fecha ingreso'])
    );
    const fechaIngreso =
      fechaIngRaw && isValidYmd(fechaIngRaw)
        ? fechaIngRaw
        : procedencia === 'Nacimiento' && fechaNacimiento
          ? fechaNacimiento
          : getTodayLaPaz();

    const estRaw = String(getCol(raw, ['estado']) ?? '').trim().toLowerCase();
    let estado: EstadoGanado = 'Actual';
    if (!estRaw || estRaw === 'actual') estado = 'Actual';
    else if (estRaw === 'gestante') estado = 'Gestante';
    else if (estRaw === 'en engorde' || estRaw === 'engorde') estado = 'En engorde';
    else if (estRaw === 'vendido') estado = 'Vendido';
    else if (estRaw === 'muerto') estado = 'Muerto';
    else errors.push('Estado inválido (Actual, Gestante, En engorde, Vendido o Muerto).');

    if (estado === 'Gestante' && sexo !== 'Hembra') {
      errors.push('El estado Gestante solo es válido para hembras.');
    }

    const observacion = String(
      getCol(raw, ['observacion', 'observacion inicial', 'nota']) ?? ''
    ).trim();

    let reuseCaravana = false;
    if (caravana) {
      if (existingActiveByCaravana.has(caravana) && estado !== 'Vendido' && estado !== 'Muerto') {
        errors.push(`La caravana "${caravana}" ya pertenece a un animal existente.`);
      } else if (existingInactiveByCaravana.has(caravana)) {
        reuseCaravana = true;
        warnings.push(`Reutiliza caravana de animal vendido/muerto ("${caravana}").`);
      }
    }

    return {
      rowNumber,
      uuid: crypto.randomUUID(),
      caravana,
      sexo,
      fechaNacimiento,
      fechaAproximada,
      madreCaravana: madreRaw,
      madreId: '',
      padreCaravana: padreRaw,
      padreId: '',
      pesoNacimiento,
      procedencia,
      fechaIngreso,
      estado,
      observacion,
      reuseCaravana,
      warnings,
      errors,
    };
  });

  const fileActiveCaravanas = new Map<string, ParsedImportRow>();
  const fileAllByCaravana = new Map<string, ParsedImportRow>();

  for (const row of parsed) {
    if (!row.caravana) continue;
    const isExistingState = row.estado !== 'Vendido' && row.estado !== 'Muerto';
    if (isExistingState) {
      if (fileActiveCaravanas.has(row.caravana)) {
        row.errors.push(
          `Caravana "${row.caravana}" duplicada en el archivo (fila ${fileActiveCaravanas.get(row.caravana)!.rowNumber}).`
        );
      } else {
        fileActiveCaravanas.set(row.caravana, row);
      }
    }
    if (!fileAllByCaravana.has(row.caravana)) {
      fileAllByCaravana.set(row.caravana, row);
    }
  }

  for (const row of parsed) {
    const mLower = row.madreCaravana.toLowerCase();
    if (!row.madreCaravana || mLower === 'desconocida' || mLower === 'desconocido') {
      row.madreId = '';
    } else if (row.madreCaravana === row.caravana) {
      row.errors.push('Un animal no puede ser su propia madre.');
    } else {
      const existingMother = existingAllByCaravana.get(row.madreCaravana);
      const fileMother = fileAllByCaravana.get(row.madreCaravana);
      if (existingMother) {
        if (existingMother.sexo !== 'Hembra') {
          row.errors.push(`La madre "${row.madreCaravana}" figura como Macho.`);
        } else {
          row.madreId = existingMother.id;
        }
      } else if (fileMother) {
        if (fileMother.sexo !== 'Hembra') {
          row.errors.push(`La madre "${row.madreCaravana}" en el archivo figura como Macho.`);
        } else {
          row.madreId = fileMother.uuid;
        }
      } else {
        row.errors.push(
          `Madre con caravana "${row.madreCaravana}" no encontrada en la ganadería ni en el archivo.`
        );
      }
    }

    if (row.padreCaravana) {
      if (row.padreCaravana === row.caravana) {
        row.errors.push('Un animal no puede ser su propio padre.');
      } else {
        const existingFather = existingAllByCaravana.get(row.padreCaravana);
        const fileFather = fileAllByCaravana.get(row.padreCaravana);
        if (existingFather) {
          if (existingFather.sexo !== 'Macho') {
            row.errors.push(`El padre "${row.padreCaravana}" figura como Hembra.`);
          } else {
            row.padreId = existingFather.id;
          }
        } else if (fileFather) {
          if (fileFather.sexo !== 'Macho') {
            row.errors.push(`El padre "${row.padreCaravana}" en el archivo figura como Hembra.`);
          } else {
            row.padreId = fileFather.uuid;
          }
        } else {
          row.errors.push(
            `Padre con caravana "${row.padreCaravana}" no encontrado en la ganadería ni en el archivo.`
          );
        }
      }
    }
  }

  const validRows = parsed.filter((r) => r.errors.length === 0);
  const invalidRows = parsed.filter((r) => r.errors.length > 0);

  const validUuids = new Set(validRows.map((r) => r.uuid));
  const remaining = [...validRows];
  const orderedValidRows: ParsedImportRow[] = [];
  const placed = new Set<string>();

  let guard = remaining.length * remaining.length + 1;
  while (remaining.length > 0 && guard-- > 0) {
    const idx = remaining.findIndex((r) => {
      const mReady = !r.madreId || !validUuids.has(r.madreId) || placed.has(r.madreId);
      const pReady = !r.padreId || !validUuids.has(r.padreId) || placed.has(r.padreId);
      return mReady && pReady;
    });
    if (idx === -1) {
      const next = remaining.shift()!;
      orderedValidRows.push(next);
      placed.add(next.uuid);
    } else {
      const [next] = remaining.splice(idx, 1);
      orderedValidRows.push(next);
      placed.add(next.uuid);
    }
  }

  return {
    rows: parsed,
    validRows,
    invalidRows,
    orderedValidRows,
  };
}
