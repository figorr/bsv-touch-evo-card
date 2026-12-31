# BSV Touch Evo Card

Tarjeta personalizada de Home Assistant para **controlar y monitorizar el clorador salino BSV Evo Touch** a través de los sensores y helpers que expone el nodo ESPHome `kc868-clorador` (Kincony KC868-A6 por Modbus).

- Elemento personalizado: `bsv-touch-evo-card`
- Un único bundle: `dist/bsv-touch-evo-card.js` (incluye el editor visual y los estilos; los iconos son MDI estándar de Home Assistant)
- Sin dependencias externas en tiempo de ejecución (no requiere Lit ni tarjetas auxiliares)
- Idiomas: español, inglés y catalán (detección automática desde Home Assistant)

| Claro | Oscuro |
| --- | --- |
| ![Vista clara](docs/preview-light.png) | ![Vista oscura](docs/preview-dark.png) |

| Alarmas (claro) | Alarmas (oscuro) | Editor visual |
| --- | --- | --- |
| ![Alarmas](docs/preview-alarm.png) | ![Alarmas en tema oscuro](docs/preview-alarm-dark.png) | ![Editor](docs/preview-editor.png) |

Vista simplificada (`show_controls: false`), solo información y avisos:

![Vista simplificada](docs/preview-simple.png)

## Características

- **Cabecera** con título, subtítulo traducido y estado del clorador en una píldora de color: Produciendo, Autolimpieza, Protección, Standby, En reposo, Apagado o Sin datos.
- **Producción actual** con indicador circular animado y marcador del objetivo configurado.
- **Lecturas del agua**: pH, ORP, salinidad y temperatura, con el objetivo de pH/ORP como subtítulo.
- **Entidades interactivas**: al pulsar sobre el indicador de producción, las lecturas del agua y de la célula, la vida útil o las etiquetas de alarma, limpieza y polaridad se abre el diálogo nativo de Home Assistant para esa entidad, con su estado y su historial. La píldora de estado de la cabecera es solo informativa. Los controles (sliders, modo e interruptores) mantienen su función.
- **Avisos y alarmas** en banners diferenciados (error en rojo, aviso en ámbar) con etiquetas para cada alarma activa: falta de flujo, falta o exceso de sal, pH, sobretemperatura, circuito abierto, cortocircuito y célula defectuosa. Si `Estado alarmas` o los sensores generales avisan sin alarma concreta, se muestra un mensaje genérico.
- **Control directo**:
  - Producción objetivo, pH objetivo, ORP objetivo y ciclo de limpieza mediante deslizadores que solo envían el valor al soltar (`input_number.set_value`).
  - Modo Auto / Manual con selector segmentado (`input_select.select_option`).
  - Standby remoto y Protección célula con interruptores tipo tarjeta (`switch.turn_on` / `switch.turn_off`). Son excluyentes en la tarjeta: mientras uno está activo, el otro aparece deshabilitado; el activo sigue disponible para desactivarlo. Las automatizaciones de Home Assistant pueden seguir usando ambos switches directamente.
  - Actualización optimista: el control refleja el cambio al instante y espera la confirmación de Home Assistant.
- **Vista simplificada**: con `show_controls: false` (o desmarcando «Mostrar controles» en el editor) se oculta todo el panel de control y la tarjeta queda solo de información: estado, producción, lecturas del agua, avisos/alarmas y, si se quiere, la sección de la célula (`show_cell`). Ideal para un dashboard de solo lectura combinado con otra vista que sí tenga controles.
- **Aviso de bomba apagada**: si `switch.bomba_piscina` está en `off`, recuerda que los cambios quedan en cola hasta encender la bomba, sin bloquear los controles.
- **Ajustes en tiempo real**: los valores `min`, `max`, `step`, `unit_of_measurement` y las opciones de modo se leen de las entidades de Home Assistant; los valores predeterminados de la tarjeta son solo respaldo.
- **Tolerancia a errores**: si una llamada a servicio falla, el estado pendiente se revierte y se muestra un aviso temporal con el error.
- **Valores no disponibles**: cuando la bomba está apagada los sensores devuelven `unknown`/`unavailable` y la tarjeta muestra `—`.
- **Diseño responsive** con *container queries*: se adapta al ancho real de la tarjeta (no al de la ventana), desde ~300 px hasta tarjetas anchas.
- **Tema claro y oscuro** usando las variables de Home Assistant (`--primary-text-color`, `--ha-card-background`, etc.).
- **Editor visual** con grupos plegables, selector de entidades (dominio filtrado), título/subtitulo, opciones de visibilidad y contador de entidades detectadas.
- **Accesibilidad**: roles ARIA en interruptores, sliders y barras de progreso, tarjetas de lectura como botones con foco visible y activación por teclado (Enter/Espacio), y soporte de `prefers-reduced-motion`.

## Instalación

### HACS (repositorio personalizado)

1. En Home Assistant, abre **HACS → ⋮ → Repositorios personalizados**.
2. Añade `https://github.com/figorr/bsv-touch-evo-card` como **Lovelace** (Panel / Dashboard).
3. Busca **BSV Touch Evo Card**, instálala y recarga la interfaz.
4. Añade la tarjeta a tu dashboard (HACS registra el recurso automáticamente).

### Manual

1. Copia `dist/bsv-touch-evo-card.js` (generado con `npm run build` o incluido en la carpeta del proyecto) a `/config/www/bsv-touch-evo-card/`.
2. En **Ajustes → Paneles → Recursos**, añade:
   - URL: `/local/bsv-touch-evo-card/bsv-touch-evo-card.js?v=1`
   - Tipo: **JavaScript moderno (módulo)**
3. Recarga la interfaz (Ctrl/Cmd + Mayús + R).
4. Añade la tarjeta con `type: custom:bsv-touch-evo-card`.

## Uso

Configuración mínima (usa todas las entidades por defecto):

```yaml
type: custom:bsv-touch-evo-card
```

Ejemplo completo:

```yaml
type: custom:bsv-touch-evo-card
title: BSV Touch Evo
subtitle: Clorador salino
show_subtitle: true
show_controls: true
show_alerts: true
show_cell: true
# language: auto   # auto | es | en | ca
entities:
  ph: sensor.kc868_clorador_ph
  bomba: switch.bomba_piscina
  # ...cualquier otra clave de la tabla de entidades
```

### Opciones de configuración

| Clave | Tipo | Por defecto | Descripción |
| --- | --- | --- | --- |
| `language` | `string` | `auto` | Idioma de la tarjeta: `auto` (sigue a Home Assistant), `es`, `en` o `ca`. |
| `title` | `string` | `BSV Touch Evo` | Título de la cabecera. |
| `subtitle` | `string` | traducido (`Clorador salino`) | Subtítulo de la cabecera. |
| `show_subtitle` | `boolean` | `true` | Muestra u oculta el subtítulo. |
| `show_controls` | `boolean` | `true` | Muestra u oculta todo el panel de control (modo, sliders e interruptores). Con `false` la tarjeta queda como vista simplificada de solo información. |
| `show_alerts` | `boolean` | `true` | Muestra u oculta los banners de avisos y alarmas. |
| `show_cell` | `boolean` | `true` | Muestra u oculta la sección de la célula electrolítica. |
| `entities` | `object` | `{}` | Sobrescribe cualquier entidad por su clave (ver tablas siguientes). |

## Entidades

Los identificadores por defecto son los que Home Assistant genera a partir de `KC868A6/kc868-clorador.yaml` (dispositivo `kc868-clorador`, nombre `KC868 Clorador`) y se han contrastado contra el registro de entidades de una instalación real: las 33 entidades existen y están habilitadas. Si en tu instalación tienen otro ID, sobrescríbelos con `entities:` o desde el editor visual. El editor muestra cuántas de las 33 entidades se detectan con la configuración actual.

### Estado

| Clave | Entidad por defecto | Uso en la tarjeta |
| --- | --- | --- |
| `estado` | `sensor.kc868_clorador_estado_clorador` | Píldora de estado de la cabecera |
| `estado_alarmas` | `sensor.kc868_clorador_estado_alarmas` | Nivel global de alarmas (`OK`, `AVISO`, `ERROR`, …) |
| `clorador_activo` | `binary_sensor.kc868_clorador_clorador_activo` | Animación del logotipo cuando está en `on` |
| `bomba` | `switch.bomba_piscina` | Aviso cuando la bomba está apagada |

### Lecturas del agua

| Clave | Entidad por defecto | Uso en la tarjeta |
| --- | --- | --- |
| `produccion_actual` | `sensor.kc868_clorador_produccion_actual` | Indicador circular principal (`%`) |
| `ph` | `sensor.kc868_clorador_ph` | Lectura de pH |
| `orp` | `sensor.kc868_clorador_orp` | Lectura de ORP (`mV`) |
| `salinidad` | `sensor.kc868_clorador_salinidad` | Lectura de salinidad (`g/L`) |
| `temperatura` | `sensor.kc868_clorador_temperatura_agua` | Temperatura del agua (`°C`) |

### Célula electrolítica

| Clave | Entidad por defecto | Uso en la tarjeta |
| --- | --- | --- |
| `corriente` | `sensor.kc868_clorador_corriente_celula` | Corriente de la célula (`A`) |
| `voltaje` | `sensor.kc868_clorador_voltaje_celula` | Voltaje de la célula (`V`) |
| `horas_celula` | `sensor.kc868_clorador_horas_celula` | Horas de uso (`h`) |
| `ciclos_limpieza` | `sensor.kc868_clorador_ciclos_limpieza_celula` | Número de ciclos de limpieza |
| `vida_util` | `sensor.kc868_clorador_vida_util_celula` | Barra de vida útil restante (`%`) |

### Controles

| Clave | Entidad por defecto | Servicio que invoca la tarjeta |
| --- | --- | --- |
| `produccion_objetivo` | `input_number.clorador_produccion_objetivo` | `input_number.set_value` |
| `ph_objetivo` | `input_number.clorador_ph_objetivo` | `input_number.set_value` |
| `orp_objetivo` | `input_number.clorador_orp_objetivo` | `input_number.set_value` |
| `ciclo_limpieza` | `input_number.clorador_ciclo_limpieza` | `input_number.set_value` |
| `modo` | `input_select.clorador_modo` | `input_select.select_option` |
| `standby` | `switch.kc868_clorador_standby_remoto` | `switch.turn_on` / `switch.turn_off` |
| `proteccion` | `switch.kc868_clorador_proteccion_celula` | `switch.turn_on` / `switch.turn_off` |

Rangos de respaldo si el helper no expone atributos (idénticos a los helpers de la instalación de referencia): producción `0–100 %` (paso `1`), pH `7,0–7,8` (paso `0,1`), ORP `500–900 mV` (paso `10`) y ciclo de limpieza `1–8 h` (paso `1`). Si tus helpers usan otros límites, la tarjeta toma automáticamente los atributos `min`, `max` y `step` de Home Assistant.

### Alarmas y estado de célula

| Clave | Entidad por defecto | Uso en la tarjeta |
| --- | --- | --- |
| `alarma_general` | `binary_sensor.kc868_clorador_alarma_clorador` | Banner de alarma genérico |
| `aviso_general` | `binary_sensor.kc868_clorador_aviso_clorador` | Banner de aviso genérico |
| `limpieza_activa` | `binary_sensor.kc868_clorador_limpieza_celula_activa` | Etiqueta «Autolimpieza en curso» |
| `polaridad_invertida` | `binary_sensor.kc868_clorador_polaridad_celula_invertida` | Etiqueta «Polaridad invertida» |
| `alarma_falta_flujo` | `binary_sensor.kc868_clorador_falta_flujo_agua` | Aviso «Falta de flujo de agua» |
| `alarma_falta_sal` | `binary_sensor.kc868_clorador_falta_sal` | Aviso «Falta de sal» |
| `alarma_exceso_sal` | `binary_sensor.kc868_clorador_exceso_sal` | Aviso «Exceso de sal» |
| `alarma_ph` | `binary_sensor.kc868_clorador_alarma_ph` | Aviso «Alarma de pH» |
| `alarma_sobretemperatura` | `binary_sensor.kc868_clorador_sobretemperatura_clorador` | Alarma «Sobretemperatura» |
| `alarma_circuito_abierto` | `binary_sensor.kc868_clorador_circuito_abierto` | Alarma «Circuito abierto» |
| `alarma_cortocircuito` | `binary_sensor.kc868_clorador_cortocircuito` | Alarma «Cortocircuito» |
| `alarma_celula_defectuosa` | `binary_sensor.kc868_clorador_celula_defectuosa` | Alarma «Célula defectuosa» |

## Editor visual

El editor va incluido en el mismo `dist/bsv-touch-evo-card.js`; no hay un fichero de editor aparte ni que registrar un segundo recurso.

- Se abre con el **lápiz de editar tarjeta** o al añadir la tarjeta desde **Añadir tarjeta → BSV Touch Evo Card** (el selector de tarjetas abre directamente la configuración visual).
- Si la edición se abre en modo YAML (por ejemplo, al crear una tarjeta manual con `type: custom:bsv-touch-evo-card`), activa el **editor visual** con el conmutador de la cabecera del diálogo o desde el menú **⋮ → Editar en el editor visual**.
- **General**: idioma, título, subtítulo y visibilidad del subtítulo.
- **Apariencia**: mostrar controles (desmárcalo para la vista simplificada), avisos/alarmas y sección de la célula.
- **Estado**, **Lecturas**, **Controles** y **Avisos y alarmas**: un selector por cada una de las 33 entidades, filtrado por dominio (`sensor`, `binary_sensor`, `switch`, `input_number` o `input_select`) y con la entidad por defecto de ESPHome como texto de ayuda.
- **Contador de entidades detectadas** con la configuración actual (por ejemplo, «33 de 33 entidades detectadas»).

Cada campo vacío usa la entidad por defecto. Al elegir otra entidad se guarda en `entities:`; al vaciar el campo se elimina el cambio y vuelve la de por defecto.

## Comportamiento

- **Estados del clorador**: se traducen desde el texto de `Estado clorador` (`Produciendo`, `Autolimpieza`, `Protección`, `Standby`, `En reposo`, `Apagado`, `Sin datos`), admitiendo también los valores en inglés y catalán.
- **Deslizadores**: mientras arrastras no se llama a ningún servicio ni se vuelve a pintar la tarjeta; la etiqueta y la barra se actualizan directamente. Al soltar se envía un único `input_number.set_value` y el control queda deshabilitado hasta que Home Assistant confirma.
- **Confirmación optimista**: cada cambio se muestra de inmediato y se reconcilia cuando llega el nuevo estado. Si en 8 segundos no llega confirmación, la tarjeta vuelve al estado real.
- **Errores**: si el servicio devuelve error, se revierte el cambio pendiente y aparece un banner rojo durante 9 segundos (descartable con la ✕).
- **Alarmas**: las de tipo error (sobretemperatura, circuito abierto, cortocircuito, célula defectuosa) se agrupan en el banner rojo; las demás, en el banner ámbar. Un error siempre se muestra por encima del aviso.
- **Más información**: las tarjetas de solo lectura y las etiquetas de alarma, limpieza y polaridad emiten el evento `hass-more-info`, por lo que abren el diálogo estándar de entidad de Home Assistant con su historial. Si una entidad no existe en `hass.states`, el botón correspondiente se muestra deshabilitado.
- **Bomba apagada**: con `switch.bomba_piscina` en `off` los controles siguen activos; el ESPHome guarda los cambios y los aplica al encender la bomba.

## Desarrollo

Requisitos: Node.js 22.

```bash
npm install
npm run build        # genera dist/bsv-touch-evo-card.js
npm run lint         # ESLint sobre src/
npm test             # tests unitarios de la lógica (node:test)
npm run watch        # build en modo vigilancia
node scripts/dev-server.mjs   # banco de pruebas en http://127.0.0.1:8765/dev/
```

El *harness* de `dev/` simula Home Assistant (`hass.states`, `callService`, `ha-icon` y `ha-form`) y carga el bundle de `dist/`, así que ejecuta `npm run build` antes de abrirlo. Parámetros de URL:

| Parámetro | Valores | Descripción |
| --- | --- | --- |
| `scenario` | `producing`, `standby`, `cleaning`, `protection`, `idle`, `warning`, `alarm`, `alarm_generic`, `pump_off`, `unavailable`, `empty` | Estado simulado del clorador |
| `theme` | `light`, `dark` | Tema del harness |
| `lang` | `es`, `en`, `ca` | Idioma de Home Assistant |
| `w` | p. ej. `300`, `420`, `620` | Ancho de la tarjeta en píxeles |
| `view` | `card`, `editor` | Muestra la tarjeta o el editor visual |
| `fail` | `1` | Fuerza errores en las llamadas a servicio para probar el banner de error |

Ejemplo: `http://127.0.0.1:8765/dev/?scenario=alarm&theme=dark&w=420`

Utilidades:

- `node scripts/fetch-dev-icons.mjs` regenera `dev/icons.json` (rutas SVG de MDI usadas por el mock de `ha-icon`).
- `node scripts/dev-server.mjs [puerto]` sirve el proyecto en `127.0.0.1` (puerto 8765 por defecto).

### Estructura

```
src/
  bsv-touch-evo-card.js          # tarjeta (render, eventos, estilos, registro)
  bsv-touch-evo-card-editor.js   # editor visual con ha-form
  entities.js                    # entidades por defecto, alarmas y grupos del editor
  logic.js                       # funciones puras (estados, alarmas, formato, precisión)
  translations.js                # resolución de idioma y helper t()
  translations/{es,en,ca}.json
dev/                             # harness de pruebas con Home Assistant simulado
tests/                           # tests unitarios (node:test)
scripts/                         # servidor de desarrollo, iconos, versión
docs/                            # capturas para README / HACS
```

### Integración con el YAML de ESPHome

La tarjeta consume las entidades generadas por `KC868A6/kc868-clorador.yaml` y presupone estos helpers de Home Assistant:

- `input_number.clorador_produccion_objetivo`
- `input_number.clorador_ph_objetivo`
- `input_number.clorador_orp_objetivo`
- `input_number.clorador_ciclo_limpieza`
- `input_select.clorador_modo` (opciones `Manual` y `Auto`)
- `switch.bomba_piscina` (entidad externa que ya controla el ESPHome)

No se necesita ninguna integración personalizada en Home Assistant: todo son entidades estándar (`sensor`, `binary_sensor`, `switch`, `input_number`, `input_select`).

## Licencia

Apache-2.0. Consulta [LICENSE](LICENSE).
