# BSV Touch Evo Card

Tarjeta de Home Assistant para **monitorizar y controlar el clorador salino BSV Evo Touch** mediante las entidades ESPHome del nodo `kc868-clorador` (Kincony KC868-A6 por Modbus).

<img src="https://raw.githubusercontent.com/figorr/bsv-touch-evo-card/main/docs/preview-light.png" width="360" alt="BSV Touch Evo Card en tema claro"> <img src="https://raw.githubusercontent.com/figorr/bsv-touch-evo-card/main/docs/preview-dark.png" width="360" alt="BSV Touch Evo Card en tema oscuro">

<img src="https://raw.githubusercontent.com/figorr/bsv-touch-evo-card/main/docs/preview-alarm.png" width="360" alt="Alarmas y avisos en tema claro"> <img src="https://raw.githubusercontent.com/figorr/bsv-touch-evo-card/main/docs/preview-alarm-dark.png" width="360" alt="Alarmas y avisos en tema oscuro">

## Incluye

- Indicador circular de producción actual con marcador del objetivo.
- pH, ORP (con objetivo), salinidad y temperatura del agua.
- Entidades pulsables: las lecturas, la vida útil y las etiquetas de alarma, limpieza y polaridad abren el diálogo de Home Assistant con su historial; la píldora de estado es solo informativa.
- Banners de alarmas y avisos con etiquetas por tipo de alarma.
- Control de producción objetivo, pH objetivo, ORP objetivo, ciclo de limpieza, modo Auto/Manual, standby remoto y protección de célula (excluyentes en la tarjeta).
- Sección de célula electrolítica: corriente, voltaje, horas de uso, ciclos, vida útil restante, autolimpieza y polaridad.
- Aviso cuando la bomba de la piscina está apagada (los cambios quedan en cola).
- Vista simplificada con `show_controls: false`: oculta el panel de control y deja solo información, avisos y (opcionalmente) la célula.
- Editor visual, entidades configurables y traducciones en español, inglés y catalán.
- Tema claro/oscuro y diseño adaptable al ancho de la tarjeta.

## Instalación

1. Añade este repositorio como repositorio personalizado en HACS (categoría **Lovelace** / **Dashboard**).
2. Instala **BSV Touch Evo Card** y recarga Home Assistant.
3. Añade una tarjeta:

```yaml
type: custom:bsv-touch-evo-card
```

Las entidades por defecto son las generadas por `kc868-clorador.yaml`; si tus IDs no coinciden, cámbialos desde el editor visual o con el mapa `entities:` de la configuración.

Consulta el [README completo](https://github.com/figorr/bsv-touch-evo-card#readme) para ver todas las entidades, opciones y el banco de pruebas de desarrollo.
