# Formato de archivo `.Shifter`

Documento técnico de referencia. Basado en la inspección **en solo lectura** de `samples/calendario prueba.Shifter` (1 de diciembre de 2026).

> Este esquema es el del archivo de prueba. **No asumir** que todas las versiones de Shifter lo usan igual: el importador debe leer siempre `sqlite_master` y `PRAGMA table_info` del archivo real y adaptarse a las columnas que existan.

## 1. Contenedor

| Propiedad | Valor observado |
|---|---|
| Formato | SQLite 3 (cabecera `SQLite format 3\0`) |
| Tamaño | 28 672 bytes (7 páginas de 4096) |
| Codificación de texto | UTF-8 (`Mañana` = `4D 61 C3 B1 61 6E 61`) |
| `user_version` | 0 |
| Tabla `android_metadata` | **No existe** |
| `integrity_check` | ok |
| Índices propios | Ninguno (solo las claves primarias) |
| SHA-256 del original | `516488b4b8aa9b9d28e3023d8e49abfcbf00e82a958b56c1d04219fb60f6a13b` (sin cambios tras el análisis) |

## 2. Tablas

```sql
CREATE TABLE dias (fecha INTEGER PRIMARY KEY, turno1 INTEGER, turno2 INTEGER, alarma1 INTEGER, alarma2 INTEGER, notas TEXT, notificacion INTEGER, hora INTEGER, alarma1T2 INTEGER, alarma2T2 INTEGER, sonido TEXT, notificacionDiaAntes INTEGER, notificacion2 INTEGER, notificacion2DiaAntes INTEGER, hora2 INTEGER, sonido2 TEXT, instruccionesDibujo TEXT, foto BLOB, horasExtraT1 INTEGER, horasExtraT2 INTEGER, ingresoExtra INTEGER, salidaAnticipadaT1 INTEGER, salidaAnticipadaT2 INTEGER, icono INTEGER, horasExtraT1Acumula INTEGER, horasExtraT2Acumula INTEGER)
CREATE TABLE tablaTurnos (_id INTEGER PRIMARY KEY, texto TEXT, horaAlarma TEXT, alarma INTEGER, alarmaDiaAntes INTEGER, color INTEGER, colorTexto INTEGER, codigoSecuencial INTEGER, textSize REAL, horaAlarma2 TEXT, alarma2 INTEGER, alarma2DiaAntes INTEGER, sonido1 TEXT, sonido2 TEXT, abreviatura TEXT, horaInicio1 TEXT, horaFinal1 TEXT, horaInicio2 TEXT, horaFinal2 TEXT, turnoPartido INTEGER, realizarAccion TEXT, ingresosHora INTEGER, ingresoHoraExtra INTEGER, tiempoDescanso INTEGER, tiempoTurno INTEGER, calcularTiempoTurnoManual INTEGER)
CREATE TABLE nombreCalendario (_id INTEGER PRIMARY KEY, nombre TEXT, posicion INTEGER, moneda TEXT)
CREATE TABLE patrones (_id INTEGER PRIMARY KEY, nombre TEXT, numeroDias INTEGER)
CREATE TABLE contenidoPatron (_id INTEGER PRIMARY KEY, idPatron INTEGER, dia INTEGER, turno1 INTEGER, turno2 INTEGER)
CREATE TABLE festivos (_id INTEGER PRIMARY KEY, fecha INTEGER, fiesta TEXT, oculto INTEGER)
```

El exportador debe reproducir **exactamente** estas sentencias `CREATE TABLE` (mismo orden de columnas y tipos declarados).

### Tipos declarados frente a tipos reales

SQLite usa afinidad de tipos: el valor guardado puede no coincidir con el tipo declarado. Observado:

| Columna | Declarado | Guardado realmente |
|---|---|---|
| `dias.hora`, `dias.hora2` | INTEGER | TEXT `"08:00"`, `"14:00"` |
| `tablaTurnos.ingresosHora`, `ingresoHoraExtra`, `tiempoTurno` | INTEGER | TEXT vacío `""` |
| `dias.notas`, `sonido`, `sonido2`, `instruccionesDibujo` | TEXT | `""` (cadena vacía, no NULL) |
| `dias.foto` | BLOB | NULL |

Al exportar hay que escribir **los mismos tipos reales** (cadenas vacías en vez de NULL, `0` en vez de NULL en enteros), porque no sabemos cómo reacciona Shifter ante NULL.

## 3. Codificación de fechas (CRÍTICO)

`dias.fecha` es un entero `AAAA*10000 + MES0*100 + DD`, donde **MES0 es el mes indexado desde 0** (enero = 0 … diciembre = 11), como `java.util.Calendar.MONTH`.

| Valor interno | Fecha real | Día de la semana |
|---|---|---|
| 20261101 | 1 dic 2026 | martes |
| 20261102 | 2 dic 2026 | miércoles |
| 20261103 | 3 dic 2026 | jueves |
| 20261104 | 4 dic 2026 | viernes |
| 20261105 | 5 dic 2026 | sábado |
| 20261107 | 7 dic 2026 | lunes |

Verificado contra la captura del usuario (diciembre de 2026) y contra el contenido (1–5 = «Día libre», 7 = nota «Veterinario»).

Consecuencias:

- Enero se codifica `AAAA00DD` (p. ej. 1 ene 2027 → `20270001`). **Ningún valor válido tiene mes 12.**
- `20261101` **no** es 1 de noviembre.
- Ordenar por el entero sigue dando orden cronológico correcto (el mes 0–11 es monótono), así que un filtro `BETWEEN` sobre valores ya convertidos es válido.

Funciones obligatorias (en `src/formats/shifter/date.ts`):

```ts
parseShifterDate(n: number): { y: number; m: number /*1-12*/; d: number }  // valida rango y día real del mes
formatShifterDate(y: number, m: number /*1-12*/, d: number): number        // y*10000 + (m-1)*100 + d
```

`parseShifterDate` debe rechazar (y marcar como «no interpretable») valores con mes > 11, día 0 o día inexistente (p. ej. 31 de abril, 29 de febrero en año no bisiesto).

**Confirmado con un segundo archivo** (`samples/calendario prueba 2.Shifter`, creado por el usuario en Shifter PRO para iPhone, SHA-256 `381a1c16…3d6f`):

| Valor interno | Fecha real | Contenido |
|---|---|---|
| 20261114 | 14 dic 2026 | turno1 = Mañana, turno2 = Tarde (dos turnos en un día) |
| 20261131 | 31 dic 2026 | Mañana / Tarde |
| 20270001 | **1 ene 2027** (mes 0, cambio de año) | Noche |
| 20280129 | **29 feb 2028** (mes 1, bisiesto) | Tarde |

Enero = `00`, febrero = `01`, diciembre = `11`. La regla queda verificada en los dos extremos del año y en bisiesto.

Otros hallazgos del segundo archivo: `nombreCalendario.moneda` pasa de NULL a `""`; los dos turnos de un día van en `turno1` y `turno2` (orden en que se asignaron, por confirmar).

`festivos.fecha` es también INTEGER; **se asume** la misma codificación, pero el archivo de prueba no tiene festivos. Pendiente de confirmar.

## 4. Colores

Enteros con signo de 32 bits en formato **ARGB de Android** (`android.graphics.Color`): `(entero & 0xFFFFFFFF)` → `0xAARRGGBB`.

| _id | Turno | `color` | Fondo | `colorTexto` | Texto |
|---|---|---|---|---|---|
| 1 | Mañana | -2407 | `#FFF699` | -10724253 | `#5C5C63` |
| 2 | Tarde | -746814 | `#F49AC2` | -9763538 | `#6B052E` |
| 3 | Noche | -8729144 | `#7ACDC8` | -16752783 | `#005F71` |
| 4 | Mañana / Tarde | -1983764 | `#E1BAEC` | -10745512 | `#5C0958` |
| 5 | Día libre | -3675698 | `#C7E9CE` | -15309480 | `#166558` |
| 6 | Cumpleaños | -6562568 | `#9BDCF8` | -16752783 | `#005F71` |
| 7 | Vacaciones | -551046 | `#F7977A` | -11204604 | `#550804` |

Alfa siempre `FF`. **Confirmado visualmente por el usuario** (1 dic 2026): coinciden con los colores de Shifter en iPhone.

Conversión inversa al exportar: `((0xFF << 24) | rgb) | 0` (forzar entero con signo de 32 bits).

## 5. Semántica de los campos

### `tablaTurnos`

| Campo | Significado | Estado |
|---|---|---|
| `_id` | Identificador; referenciado por `dias.turno1/turno2` y `contenidoPatron` | Seguro |
| `texto` | Nombre del turno | Seguro |
| `abreviatura` | Texto corto en la celda | Seguro |
| `color`, `colorTexto` | ARGB (ver §4) | Muy probable |
| `codigoSecuencial` | Orden en la lista (1..7, igual a `_id` aquí) | Probable |
| `textSize` | Tamaño de letra en la celda (12.0) | Probable |
| `horaInicio1`, `horaFinal1` | Franja 1 `"HH:MM"` | Seguro |
| `horaInicio2`, `horaFinal2` | Franja 2 | Seguro |
| `turnoPartido` | 1 = usa la franja 2 | Seguro (solo «Mañana / Tarde» = 1 y tiene franja 2 real) |
| `horaAlarma`, `alarma`, `alarmaDiaAntes` | Alarma 1: hora, activada (0/1), el día antes (0/1) | Probable |
| `horaAlarma2`, `alarma2`, `alarma2DiaAntes` | Alarma 2 | Probable |
| `sonido1`, `sonido2` | Sonido de alarma (vacío = predeterminado) | Probable |
| `realizarAccion` | Cadena de 6 dígitos `"000000"`, probablemente flags | **Desconocido** |
| `ingresosHora`, `ingresoHoraExtra` | Ingreso por hora / hora extra (vacío) | Por confirmar formato numérico |
| `tiempoDescanso` | Descanso (minutos?) | Por confirmar unidad |
| `tiempoTurno`, `calcularTiempoTurnoManual` | Duración manual del turno | Por confirmar formato |

**Valores «sin horario»:** los turnos de día completo (Día libre, Cumpleaños, Vacaciones) tienen `horaInicio1 = horaFinal1 = "00:00"`. La franja 2 vale `"15:00"/"15:00"` cuando no es partido (valor por defecto de Shifter). Regla de importación:

- Franja con inicio == fin → **sin horario** (no se inventan horas).
- Franja 2 solo se importa si `turnoPartido = 1` **y** inicio ≠ fin.
- Al exportar un turno sin horario se escribe `"00:00"/"00:00"` y franja 2 `"15:00"/"15:00"`.

Turno nocturno (Noche 21:00 → 07:00): fin < inicio ⇒ cruza medianoche (10 h). Sigue siendo **una sola celda** en el día de inicio.

### `dias`

| Campo | Significado | Estado |
|---|---|---|
| `fecha` | Clave primaria, ver §3. Una fila por día como máximo | Seguro |
| `turno1`, `turno2` | `_id` de `tablaTurnos`; **0 = vacío** | Seguro |
| `notas` | Nota libre del día (una sola cadena) | Seguro |
| `hora`, `hora2` | `"08:00"` / `"14:00"` en todas las filas, incluso sin turno → valores por defecto, probablemente hora de la notificación de la nota. **No son horas trabajadas** | Probable |
| `notificacion`, `notificacionDiaAntes`, `notificacion2`, `notificacion2DiaAntes`, `sonido`, `sonido2` | Recordatorios de la nota | Probable |
| `alarma1`, `alarma2`, `alarma1T2`, `alarma2T2` | Alarmas por día de turno 1 / turno 2 | Probable |
| `foto` | BLOB: JPEG normal (empieza por FF D8 FF, con EXIF), verificado con un archivo real con 2 fotos (1,3 y 1,9 MB). Una foto por día; el día puede no tener nota | **Verificado en ambos sentidos**: lectura con archivo real y exportación (PRUEBA 4, 3 dic 2026): Shifter PRO importó las fotos del 10 y 11 de marzo de 2027 correctamente |
| `instruccionesDibujo` | Dibujo a mano sobre el día (vacío) | **Formato desconocido** |
| `icono` | Índice de un icono interno de Shifter (0 = ninguno) | **Tabla de iconos desconocida** |
| `horasExtraT1`, `horasExtraT2`, `salidaAnticipadaT1`, `salidaAnticipadaT2`, `ingresoExtra` | Ajustes por día | Unidad por confirmar (¿minutos?) |
| `horasExtraT1Acumula`, `horasExtraT2Acumula` | Flags | Desconocido |

### `nombreCalendario`

`nombre` = «calendario prueba», `posicion` = 1, `moneda` = NULL. Una fila por archivo: **un archivo `.Shifter` = un calendario**.

### `patrones` / `contenidoPatron` / `festivos`

Vacías en la prueba. Estructura deducida: `contenidoPatron.idPatron → patrones._id`, `dia` = posición en el ciclo (¿0 o 1 en base?), `turno1/turno2 → tablaTurnos._id`. Pendiente de un archivo con datos.

## 5 bis. Estado de verificación (2 dic 2026)

| Dato | Estado |
|---|---|
| Fechas con mes 0–11 (dias) | **Verificado** (2 archivos reales, incl. ene, feb bisiesto, dic) |
| Colores ARGB con signo | **Verificado** por el usuario |
| `turno1`/`turno2` (2 turnos al día), 0 = vacío | **Verificado** |
| Horario 00:00–00:00 = sin horario; 2.ª franja solo con `turnoPartido=1` | **Verificado** |
| Esquema `CREATE TABLE` | **Verificado** (el exportador lo reproduce idéntico, comprobado con Python) |
| Exportación abre en Shifter PRO (iPhone) | **VERIFICADO con PRUEBA 2** (2 dic 2026): se importa, crea un calendario nuevo con el nombre de `nombreCalendario`, y se ven bien: Día libre 1–5 dic (verde, sin horario), nota «Veterinario» el 7, dos turnos el 14 (M arriba y T abajo, mitades horizontales), M/T el 31, enero 2027 vacío (intervalo respetado), lista de 5 turnos con horarios (8–14, 14–21, 21–7, 10–14/16–20, sin horario). Pendiente: PRUEBA 3 (turnos creados desde cero, 1 ene 2027, 29 feb 2028) y PRUEBA 1 |
| Exportación PRUEBA 3 (turnos y días creados desde cero en Mi Calendario) | **VERIFICADO** (2 dic 2026): turnos «Guardia MiCal» (8:00–15:00, rojo, texto blanco) y «Libre MiCal» (sin horario, verde); 1 ene 2027 = GMC con nota «Nota de prueba» visible en la celda; 2 ene 2027 = LMC; **29 feb 2028 = GMC arriba y LMC abajo** (2 turnos, mitades horizontales); lista de turnos con solo esos 2. Colores y horarios correctos |
| Cómo se importa en Shifter (iPhone) | Shifter **no tiene botón de importar**: se **comparte el archivo .Shifter con la app Shifter** (hoja de compartir de iOS) y sale «Importar». Muestra una lista de **10 calendarios (huecos)**: «1 Principal, 2 calendario prueba, 3…, 4–10 Sin nombre». El usuario marca UNO y Shifter avisa: «El calendario "X" se sobreescribirá con el calendario importado. Esta acción NO se puede deshacer». **Por tanto importar SUSTITUYE el hueco elegido (no crea uno nuevo, no fusiona)**; con un hueco vacío («Sin nombre») no se pierde nada. El nombre del calendario pasa a ser el de `nombreCalendario`. Shifter admite 10 calendarios como máximo. |
| `foto` (BLOB), `instruccionesDibujo`, `icono` | **Sin verificar** (todos vacíos en las muestras) |
| `festivos` (codificación de fecha, `oculto`) | **Sin verificar** (tabla vacía) |
| `patrones`/`contenidoPatron` (base de `dia`) | **Sin verificar** (tabla vacía) |
| Formato de `ingresosHora`, `ingresoHoraExtra`, `tiempoDescanso`, `tiempoTurno` | **Sin verificar** (vacíos) |

## 6. Importación (reglas)

1. Abrir con sql.js **en memoria** a partir de los bytes del archivo (el original nunca se toca).
2. Leer esquema real; columnas ausentes → valor por defecto; columnas desconocidas → guardar en `sourceMeta`.
3. Convertir `fecha` con `parseShifterDate`; filas no válidas → lista «no interpretado» de la vista previa.
4. Filtrar por intervalo **inclusivo** `[desde, hasta]` **antes** de crear nada.
5. Importar solo los turnos referenciados en el intervalo (más opción de importar todo el catálogo).
6. Guardar en cada elemento importado su origen (`sourceMeta`: archivo, `_id`, valores crudos) para exportar sin pérdidas.

## 7. Exportación (reglas)

1. Crear una base nueva con sql.js, ejecutar las `CREATE TABLE` de §2 literalmente.
2. `fecha` con `formatShifterDate`; turnos con `_id` 1..N y `codigoSecuencial` correlativo.
3. Rellenar todos los campos con los mismos tipos reales que Shifter (cadenas vacías, ceros).
4. Si el dato vino de Shifter, reutilizar los valores crudos de `sourceMeta` para campos que Mi Calendario no modela.
5. Validar: reabrir el archivo generado con el propio importador (ida y vuelta) y comparar.
6. **Prueba real obligatoria:** importarlo en Shifter PRO antes de declarar la compatibilidad.

## 8. Limitaciones conocidas

- Varias notas por día en Mi Calendario ↔ un único campo `notas` en Shifter: al exportar se concatenan (una por línea) y se avisa.
- Iconos, fotos y dibujos: formato no verificado; se conservan en crudo, sin garantía de mostrarse.
- Más de dos turnos por día no caben en Shifter.
- Archivo de prueba sin festivos, patrones, fotos ni varias filas `nombreCalendario`: esas partes no están verificadas.
