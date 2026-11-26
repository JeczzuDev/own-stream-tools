# Spec — Timer de maratón GTA (`gta_marathon.html`)

Estado: **fase 1 en curso, falta elegir las fuentes** · 2026-11-26

Overlay de OBS para la **«MARATÓN SAGA GTA — Desde GTA III a GTA VI»**: **1 hora por juego**,
**5 minutos de pausa** entre juegos, una cuenta atrás antes del inicio y un estilo visual distinto
para cada juego.

---

## 1. Decisiones tomadas

| Tema | Decisión |
|---|---|
| ¿Ampliar `timer.html` o empezar uno nuevo? | **Archivo nuevo**, `gta_marathon.html`, de un solo archivo como el resto de overlays. `timer.html` es un timer genérico con 3 modos; la maratón es una máquina de estados con catálogo y temas, y meterla ahí lo complicaría. **Se copian sus patrones probados** (ver §8), no su código entero. |
| Transiciones | **Semiautomáticas.** Cuando termina la hora, la pausa empieza sola. Cuando termina la pausa, el overlay muestra «PREPARADOS» y espera a que el operador pulse para empezar el siguiente juego. |
| Estado inicial | **Cuenta atrás hasta una hora** («EMPIEZA EN 12:34») con el lineup visible. Al llegar a cero muestra «EN BREVE» y espera a que el operador pulse para arrancar. |
| Información en pantalla | Título de la maratón + título del juego + timer, más **siguiente juego** y **lineup completo**. |
| Catálogo | **Juegos principales, spin-offs y las expansiones de IV.** El operador marca cuáles entran y en qué orden. **El lineup por defecto es de GTA III a GTA VI** (6 juegos). |
| Nombre | Largo: **«MARATÓN SAGA GTA — Desde GTA III a GTA VI»** (título + subtítulo). Corto: **«MARATÓN SAGA GTA»**, para el layout `compact`. Los dos se pueden editar. |
| Red | **Nada se descarga.** OBS carga el archivo como `file://` y tiene que verse igual sin internet. Las fuentes van **embebidas** en un CSS generado (§4.2), así que no hace falta instalarlas. |
| Logos | **Títulos solo con tipografía** por defecto. Cada juego puede tener un logo PNG local opcional (`assets/gta/<id>.png`) que tú pones. |
| Repo público | Las carátulas de Rockstar y las fuentes comerciales o «solo uso personal» **no se suben**. Quedan en local y están ignoradas por git; [`references/gta/SOURCES.md`](../references/gta/SOURCES.md) dice de dónde se vuelven a descargar. |

---

## 2. Máquina de estados

```
            [Empezar maratón]                 hora agotada (auto)
  IDLE ─────────────────────────► SESSION(i) ───────────────────► BREAK(i→i+1)
  "EMPIEZA EN 12:34"                60:00 ↓                         05:00 ↓
  → a 00:00: "EN BREVE"               │                               │ pausa agotada (auto)
                                      │ último juego (auto)           ▼
                                      ▼                            READY(i+1)
                                   FINISHED  ◄──────────────       "PREPARADOS"
                                                                      │ [Iniciar siguiente juego]
                                                                      ▼
                                                                  SESSION(i+1)
```

| Fase | Qué muestra el timer | Tema visual | Cómo termina |
|---|---|---|---|
| `idle` | Cuenta atrás a la hora objetivo; al llegar a cero, el texto «EN BREVE» | Neutral de la maratón | Botón **Empezar maratón** (se puede pulsar antes de llegar a cero) |
| `session` | 60:00 → 00:00 | Del juego actual | **Automático** a `break`, o a `finished` si era el último |
| `break` | 05:00 → 00:00 + «A continuación: X» | Del **siguiente** juego, como adelanto | **Automático** a `ready` |
| `ready` | Texto «PREPARADOS» + título del siguiente juego (sin número) | Del siguiente juego | Botón **Iniciar siguiente juego** |
| `finished` | «¡MARATÓN COMPLETADA!» + lineup completo, todo marcado | Neutral | Solo con **Reiniciar maratón** |

**Pausa de emergencia** (si el juego crashea, por ejemplo): no es una fase. Es `run.running = false`
dentro de `session` o `break`. El overlay muestra una etiqueta «PAUSADO» y el tiempo deja de correr.

**En `ready`, el panel muestra cuánto te estás retrasando** («+02:14 sobre la pausa»). El overlay no lo
muestra.

### 2.1 Las transiciones se deducen de los timestamps

Igual que en `timer.html`, el estado guarda `{ running, since, base }` y nunca un contador por segundo.
Las transiciones automáticas se calculan con una función pura `resolve(state, now)`:

- La pausa empieza en el **momento exacto en que terminó la sesión**
  (`since + duración − base`), no en el `Date.now()` del tick que lo detectó.
- Si OBS estuvo cerrado y en ese tiempo pasaron la sesión y la pausa enteras, `resolve` encadena las dos
  y queda en `ready`.
- Como el resultado es determinista, da igual qué documento (display o panel) detecte el cambio
  primero: los dos llegan al mismo estado, y escribirlo dos veces no hace daño.

Consecuencia: refrescar el Browser Source, cambiar de escena o reabrir OBS a mitad de maratón **retoma
el punto exacto**.

---

## 3. Catálogo de juegos

Todos los títulos se pueden editar en el panel. Vienen marcados por defecto los 6 juegos que van
**de GTA III a GTA VI**, en orden cronológico.

| Grupo | id | Título en pantalla | Año | Marcado por defecto |
|---|---|---|---|---|
| Principales | `gta1` | Grand Theft Auto | 1997 | |
| | `gta2` | GTA 2 | 1999 | |
| | `gta3` | GTA III | 2001 | ✔ |
| | `vc` | Vice City | 2002 | ✔ |
| | `sa` | San Andreas | 2004 | ✔ |
| | `gta4` | GTA IV | 2008 | ✔ |
| | `gta5` | GTA V | 2013 | ✔ |
| | `gta6` | GTA VI | 2026 | ✔ |
| Spin-offs | `london69` | London 1969 | 1999 | |
| | `advance` | GTA Advance | 2004 | |
| | `lcs` | Liberty City Stories | 2005 | |
| | `vcs` | Vice City Stories | 2006 | |
| | `ctw` | Chinatown Wars | 2009 | |
| Expansiones de IV | `tlad` | The Lost and Damned | 2009 | |
| | `tbogt` | The Ballad of Gay Tony | 2009 | |

Nota: GTA VI salió el 19-nov-2026 solo en PS5 y Xbox Series. Para jugarlo hay que capturar la consola.

---

## 4. Temas por juego

Los temas están **inspirados** en la identidad visual de cada juego. No reproducen los logos oficiales:
se construyen con tipografía y CSS (colores, contorno, sombra, degradado y un adorno).

### 4.1 Qué fuente lleva cada parte

La investigación ([gta.wiki – Fonts](https://gta.wiki/w/Fonts)) da un patrón claro para toda la saga 3D:

- **«grand theft auto» y los dígitos del timer → Pricedown.** Es la del logo y también la del
  **reloj y el dinero en el HUD** de III, VC, SA, IV y V. Usarla en el timer es lo más fiel al juego,
  y ya la tienes instalada.
- **Lo que distingue a cada juego es la fuente de su título.** Ese es el campo `title` del tema.

| id | Fuente original del título | Candidatas en el comparador | Paleta propuesta | Adorno |
|---|---|---|---|---|
| `gta3` | Bevan (**es libre**, OFL) | Bevan · Ultra · Abril Fatface · Pricedown | Blanco y negro, un acento | Rejilla de viñetas como la carátula |
| `vc` | BrushScrD modificada | Brush Script MT · Rage Italic · Yellowtail · Mr Dafoe · Kaushan | Rosa neón, cian y atardecer | Glow neón |
| `sa` | Diploma | Diploma · Old English Text MT · UnifrakturMaguntia · Pirata One · Grenze Gotisch · Beckett | Título negro con contorno blanco, verde y dorado | Contorno doble |
| `gta4` | a_CampusGrav | a_CampusGrav · Graduate · Rockwell Extra Bold · Clarendon | Gris desaturado, sepia y acento ámbar | Grano / viñeta |
| `gta5` | Legal Tender («FIVE»); SignPainter en el HUD | Legal Tender · DM Serif Display · Abril Fatface · Bodoni MT Black; SignPainter · Pacifico · Courgette · Yellowtail | Verde dinero y blanco | Cinta detrás del título |
| `gta6` | Sin identificar: el «VI» está dibujado a medida | Abril Fatface · DM Serif Display · Bodoni MT Black · Ultra · Bevan | Degradado rosa, naranja y morado, contorno blanco, sombra azul marino | Degradado de atardecer |
| `lcs` | Aachen Bold | Aachen · Rockwell Extra Bold · Bevan | Como `gta3`, acento rojo | Rejilla |
| `vcs` | Parecida a Brush Script MT | Brush Script MT · Rage Italic · Yellowtail · Mr Dafoe | Como `vc`, más cálida | Glow neón |
| `ctw` | Bruce Mikita | Bruce Mikita · Luckiest Guy | Rojo y amarillo, contorno negro | Trama de puntos |
| `tlad` | Dibujada a mano (Mesquite en los menús) | Mesquite · Rye · Stencil | Gris carbón y naranja óxido | Textura sucia |
| `tbogt` | DIN Bold | Bahnschrift (basada en DIN) · Barlow Condensed | Rosa y morado metálicos | Brillo |
| `gta2` | Microgramma D | Microgramma · Michroma · Tomorrow | Naranja y verde retro-futuristas | Scanlines |
| `gta1` | Powerhouse (no disponible) + Clarendon | Clarendon · Haettenschweiler · Impact | A sacar de la carátula | Contorno grueso |
| `london69` | Artistry JNL (comercial, no disponible) | Cooper Black · Bauhaus 93 | Rojo, blanco y azul | Diana mod |
| `advance` | Rage Italic | Rage Italic | Como `gta3`, acento naranja | Rejilla |
| `neutral` | — | Pricedown | Blanco y un acento | Ninguno |

**La elección de fuentes es tuya:** abre [`references/gta/compare-fonts.html`](../references/gta/compare-fonts.html),
marca una candidata por juego y pégame el resumen. Cada candidata está etiquetada como *Original*,
*Libre* (OFL/Apache) o *Instalada*, con su licencia real.

**Las paletas siguen siendo una propuesta.** Los hex se fijan al construir los temas, sacándolos de
las carátulas y capturas de `references/gta/`.

### 4.2 Cómo llegan las fuentes al overlay

- **Embebidas, no instaladas.** `tools/embed-fonts.mjs` convierte las fuentes elegidas en un CSS de
  `@font-face` con data URIs, y el overlay lo enlaza con `<link>`. Así se cargan en `file://` (Chromium
  bloquea las `url()` de fuentes entre archivos locales, pero no una hoja enlazada con data URIs) y OBS
  las muestra **sin instalar nada**.
- **El CSS generado no va al repo** si incluye alguna fuente que no sea libre: se regenera en local.
  Las OFL/Apache sí podrían subirse.
- **Chrome no siempre acepta el nombre de familia que muestra Windows.** Comprobado en este PC:
  «Rage Italic» solo funciona como `font-family: "Rage"; font-style: italic`, y «Rockwell Extra Bold»
  como `"Rockwell"` con `font-weight: 800`. Las fuentes del sistema que se usen deben verificarse
  midiéndolas (canvas), no fiándose del nombre.
- **Algunas fuentes antiguas hay que repararlas.** Chrome rechazó a_CampusGrav y Aachen («OTS parsing
  error»), así que se reescribieron con fontTools (`(rebuilt).ttf`).

### 4.3 Modelo de datos de un tema

```js
theme: {
  title: { family: 'GTA Title VC', weight, style, case: 'upper'|'as-is',
           fill: 'solid'|'gradient', color, gradient: ['#…', '#…'], stroke: {w, color},
           shadow: {x, y, blur, color} },
  timer: { family: 'Pricedown', color, stroke, shadow },  // Pricedown en todos salvo que se decida otra cosa
  accent, accent2,                                         // chips del lineup, barras, etiquetas
  ornament: 'none'|'grid'|'neon'|'ribbon'|'scanlines'|'halftone'|'sunset'|'grain'|'grunge'|'mod',
  logo: null | 'assets/gta/<id>.png'
}
```

- Si una fuente no se está viendo, el panel avisa en vez de caer en Arial en mitad del directo.
- Los dígitos del timer van en celdas de ancho fijo para que no bailen, porque Pricedown no tiene `tnum`.

---

## 5. Composición del overlay

Hay **dos layouts**, y en el panel se elige cuál usa cada fase:

| Layout | Fases por defecto | Contenido |
|---|---|---|
| `full` (centrado y grande) | `idle`, `break`, `ready`, `finished` | Título de la maratón · título del juego · timer · línea de estado («A continuación: X») · lineup |
| `compact` (en un borde) | `session` | Título del juego + timer, y el nombre corto de la maratón en pequeño. Lineup oculto o en versión mini |

Durante la sesión el overlay va **encima del gameplay**, así que no puede tapar el HUD del juego.
**Por defecto va en el centro del borde derecho**, y la posición se irá ajustando en directo. En el panel
se elige entre las 4 esquinas y los centros de los bordes izquierdo y derecho, más un desplazamiento
fino en X/Y y una escala. Cada juego puede tener su propia posición, porque el HUD cambia de un juego
a otro (en V e IV la parte derecha suele estar libre; en SA el HUD ocupa arriba a la derecha).

**Lineup:** una fila de chips con el título corto de cada juego, en tres estados:
jugado (✔, atenuado) · actual (resaltado con el acento del tema) · pendiente.

**Ajuste automático del título:** los nombres largos («The Ballad of Gay Tony») reducen su tamaño hasta
caber en el ancho máximo. Nunca se cortan ni saltan de línea.

**Fondo:** el overlay es transparente. Para las pantallas de pausa, el fondo lo ponen tus `*_bg.html`
en la escena. Opcionalmente, cada tema puede llevar una caja translúcida detrás.

### 5.1 Animaciones

- **Cambio de tema:** fundido de unos 600 ms entre el tema saliente y el entrante.
- **Fin de sesión:** un banner «¡HORA COMPLETADA!» con el estilo del juego durante 4 s, y luego entra
  la pausa. Se puede desactivar.
- Todo se calcula a partir de timestamps, así que un refresco en mitad de una animación no la reinicia
  desde el principio.

---

## 6. Panel del operador

No usa `<select>`, `<input type=color>` ni `confirm()`, porque en OBS fallan. Todo son botones, texto y
números.

1. **Transporte** (arriba, botones grandes)
   - **Botón principal según la fase:** Empezar maratón → Pausar / Reanudar → Iniciar siguiente juego.
   - Ajustes: −1 m · +1 m · +5 m (sobre la fase que esté corriendo).
   - **Terminar sesión ahora** (pasa a la pausa) · **Saltar pausa** (pasa a `ready`).
   - **Volver a la sesión (+5 min)**, solo durante `break`: reabre el juego anterior con 5 minutos
     más, para cuando la hora se acaba en mitad de una misión.
   - **Reiniciar maratón**: hay que pulsarlo dos veces («¿Seguro? Pulsa otra vez»).
2. **Estado:** fase, juego N de M, tiempo real transcurrido de la maratón y retraso acumulado en `ready`.
3. **Configuración:** título de la maratón (por defecto «MARATÓN SAGA GTA»), subtítulo (por defecto
   «Desde GTA III a GTA VI»), nombre corto (por defecto «MARATÓN SAGA GTA»), hora de inicio (HH:MM, fecha
   opcional), duración de la sesión (60 min), duración de la pausa (5 min), layout de cada fase y
   posición del layout `compact` (global o por juego).
   - Muestra la duración total estimada: *N juegos × 60 + (N−1) × 5*. Con el lineup por defecto
     (6 juegos) salen **6 h 25 min**.
4. **Lineup:** el catálogo agrupado con casillas para marcar y botones ▲▼ para ordenar.
   - Una vez empezada la maratón solo se pueden editar los juegos pendientes. El jugado y el actual
     quedan bloqueados.
5. **Textos:** todos los textos de pantalla se pueden editar («EMPIEZA EN», «EN BREVE», «PAUSA»,
   «A continuación», «PREPARADOS», «¡MARATÓN COMPLETADA!», «¡HORA COMPLETADA!»).
6. **Temas:** vista previa de cualquier tema **dentro del panel** (no en el stage, que en la vista
   inline sale al aire) y el estado de las fuentes de cada tema.
7. **Sincronía y OBS:** URL del display limpio con botón para copiarla, y heartbeat (como en
   `timer.html`).

**Atajos de teclado:** Espacio = botón principal · N = siguiente/saltar · +/− = ±1 min.

---

## 7. URLs y vistas

| URL | Vista |
|---|---|
| `gta_marathon.html` | **Inline (por defecto):** overlay arriba y panel debajo, en un solo documento. Se recorta el panel en OBS. |
| `gta_marathon.html?panel=off` | Solo el display, transparente |
| `gta_marathon.html?control=1` | Solo el panel (Custom Browser Dock) |
| `?id=x` | Maratón independiente con su propio estado |
| `?stageh=75` | Porcentaje de altura del stage en la vista inline |
| `?demo=themes` | **Laboratorio de temas:** todos los temas a la vez, para la fase 1. Nunca se usa en directo. |

Recuerda: para pasar parámetros en OBS hay que desmarcar «Archivo local» y escribir la URL `file:///D:/…`
a mano.

---

## 8. Requisitos técnicos (heredados de `timer.html`)

- **Un solo archivo** HTML con CSS y JS dentro, sin build ni dependencias.
- **Estado por timestamps** en `localStorage`, en la clave `gtam_state_<id>`, con `rev` monotónico y
  merge profundo con los valores por defecto (para que un estado guardado por una versión anterior
  siga arrancando).
- **Tres vías de sincronía**: BroadcastChannel, el evento `storage` y un poll cada 400 ms, más un
  heartbeat visible. La vista inline no las necesita porque todo vive en un documento.
- **Tick cada 100–250 ms.** El DOM solo se toca cuando cambia algo.
- `html, body` transparentes. El overlay nunca hace scroll; el panel en vista `control` sí.
- Todos los accesos a `localStorage` van en `try/catch`, porque en `file://` el origin puede ser opaco.

---

## 9. Plan de implementación

| Fase | Entregable | Puerta para pasar a la siguiente |
|---|---|---|
| **1a. Referencias y fuentes** ✅ hecho | Carátulas y capturas en `references/gta/`, fuentes originales y alternativas libres, comparador `compare-fonts.html`, `tools/embed-fonts.mjs` | **Tú eliges una fuente por juego** en el comparador |
| **1b. Laboratorio de temas** | `?demo=themes`: los temas en rejilla con las fuentes elegidas, cada uno con título y timer de ejemplo | **Tú validas cada tema** comparándolo con las referencias. Se fijan los hex. |
| **2. Núcleo** | Máquina de estados + `resolve()` + transporte + persistencia, con tema neutral | Prueba con duraciones cortas (sesión de 1 min, pausa de 20 s): refrescar en cada fase retoma bien |
| **3. Lineup y layouts** | Editor de catálogo, chips, `full`/`compact`, «A continuación» | Recorrido completo de 3 juegos con duraciones cortas |
| **4. Temas y animaciones** | Temas aplicados por fase, fundido, banner de fin de sesión, ajuste del título | Verlo en OBS real: recorte inline + vista `?panel=off` con el dock |
| **5. Ensayo general** | Maratón simulada completa con duraciones cortas en OBS | Sin saltos ni desincronías; cerrar y reabrir OBS a mitad de maratón retoma bien |

---

## 10. Criterios de aceptación

- [ ] Con hora objetivo 21:00, a las 20:47:30 el overlay muestra «EMPIEZA EN 12:30».
- [ ] Al acabar los 60:00 la pausa empieza sola, sin intervención; al acabar la pausa queda en
      «PREPARADOS» y **no** arranca hasta que pulsas.
- [ ] Al acabar el último juego no hay pausa: pasa directamente a «¡MARATÓN COMPLETADA!».
- [ ] Si refrescas el Browser Source a mitad de una sesión, el timer sigue en el mismo segundo.
- [ ] Si cierras OBS 8 minutos con 3 minutos de sesión por delante y lo vuelves a abrir, aparece
      `ready` con el siguiente juego.
- [ ] Cada juego se ve con su tema. Si falta una fuente, el panel avisa.
- [ ] La vista previa de temas del panel nunca aparece en el stage.
- [ ] Todo funciona sin internet.

---

## 11. Preguntas abiertas

1. **Fuentes:** elegir una por juego en `references/gta/compare-fonts.html` (bloquea la fase 1b).
   - **Ojo con las licencias si el canal está monetizado.** Usar en directo una fuente «solo uso
     personal» (Legal Tender, Beckett) o comercial sin licencia (SignPainter, Microgramma, Bank Gothic,
     Mesquite, Clarendon) es uso comercial. Las *Libres* y las *Instaladas* no tienen ese problema.
2. **Paletas:** se fijan en la fase 1b con las referencias de `references/gta/`.
3. **Posición del `compact`:** centro del borde derecho para empezar; se ajusta probando cada juego.
4. **Fuera de la v1:** controlar la maratón desde `own_stream_portal` (botones en el móvil). Hace falta
   un canal deck → overlay; por ejemplo, que el overlay consulte el servidor del deck en `localhost:8420`.

### Resueltas el 2026-11-26

- Referencias: las recopilé yo, en `references/gta/` (no van al repo, ver [SOURCES.md](../references/gta/SOURCES.md)).
- Nombre: «MARATÓN SAGA GTA — Desde GTA III a GTA VI»; versión corta «MARATÓN SAGA GTA».
- Alcance: el lineup por defecto es de GTA III a GTA VI.
