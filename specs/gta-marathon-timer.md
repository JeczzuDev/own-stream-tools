# Spec — Timer de maratón GTA (`gta_marathon.html`)

Estado: **implementado (`gta_marathon.html`); falta el ensayo en OBS real (fase 5)** · 2026-11-26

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
| Información en pantalla | Nombre de la maratón + «grand theft auto» con el icono del juego + timer (lo más grande), más **siguiente juego** y **lineup completo**. |
| Catálogo | **Juegos principales, spin-offs y las expansiones de IV.** El operador marca cuáles entran y en qué orden. **El lineup por defecto es de GTA III a GTA VI** (6 juegos). |
| Nombre | Largo: **«MARATÓN SAGA GTA — Desde GTA III a GTA VI»** (título + subtítulo). Corto: **«MARATÓN SAGA GTA»**, para el layout `compact`. Los dos se pueden editar. |
| Red | **Nada se descarga.** OBS carga el archivo como `file://` y tiene que verse igual sin internet. Pricedown ya está instalada en este PC; los iconos son PNG locales. |
| Identidad por juego | **Una sola tipografía (Pricedown).** Cada juego se distingue por su **icono oficial** a la derecha de «grand theft auto» y por el **color de la sombra** de ese texto (§4). |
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

## 4. Identidad visual por juego

**Decisión del 2026-11-26:** una sola tipografía para todo. Cada juego se distingue por **su icono oficial**
y por **el color de la sombra**, no por la fuente. Las fuentes por juego quedan descartadas por ahora
(el comparador `compare-fonts.html` se conserva por si se retoma).

### 4.1 Composición

```
   MARATÓN SAGA GTA                              ← nombre de la maratón, pequeño
   grand theft auto  [ICONO]                     ← Pricedown, contorno negro + sombra de color
        59:59                                    ← el timer: lo más grande
```

- **«grand theft auto»: siempre en Pricedown,** blanco, con **contorno negro** y una **sombra desplazada,
  poco difuminada, del color del juego**. Es lo que cambia de un juego a otro junto con el icono.
- **Icono oficial a la derecha del texto:** la marca del juego **sin** «grand theft auto» («III», «Vice
  City», «San Andreas», «IV», la «V» con la cinta, el «VI»…). Va a altura fija y es una imagen, no texto.
- **El timer es el protagonista:** en Pricedown, blanco con contorno negro, bastante más grande que el
  título. Pricedown es además la fuente del reloj y el dinero en el HUD de III a V.
- **Elegido el 2026-11-26** en [`references/gta/compare-layout.html`](../references/gta/compare-layout.html),
  que ya abre con estos valores:

  | Opción | Valor |
  |---|---|
  | «grand theft auto» | **Apilado** en tres líneas, como el logo |
  | Sombra | **Media**: desplazamiento 7 px y desenfoque 3 px (a 1080p, en la vista `full`; escala con el texto) |
  | Sombra de color en el timer | **Sí**, la misma sombra, 1,6 veces más desplazada |
  | Timer | **Grande**: 300 px a 1080p en `full` y 150 px en `compact` |

  Tamaños de referencia a 1080p: en `full`, «grand theft auto» a 92 px, icono de 270 px de alto y
  nombre de la maratón a 34 px; en `compact`, 40 px, 118 px y 18 px.

### 4.2 Iconos

- Salen de los logos oficiales (Wikimedia Commons en SVG, y gta.wiki para V). `tools/extract-gta-icons.mjs`
  quita «grand theft auto» de cada logo y deja `references/gta/icons/<id>.png`, transparente y recortado.
  Cada juego tiene su receta, porque cada logo está construido de forma distinta (capas separadas, piezas
  por posición, recorte o separación por color). Detalle en
  [SOURCES.md](../references/gta/SOURCES.md).
- **Calidad actual:** limpios III, VC, SA, IV, V (emblema de Fandom que aportaste en `.webp`), VI, LCS,
  VCS (SVG por capas), CTW y Advance, además de GTA 1, GTA 2 y London, cuyo logo ya es solo icono.
  TLAD y TBoGT salen de PNG pequeños, pero sirven.
- **Cómo llegan al overlay:** como `<img>` con ruta relativa (`references/gta/icons/<id>.png`, desde la raíz
  del repo), que funciona en `file://`. Si falta uno, se ve el título del juego en su lugar y el panel avisa.
  Son marcas registradas de Rockstar: se usan para identificar el juego que se está jugando y **no se
  suben al repo**.

### 4.3 Colores

**Elegidos el 2026-11-26.** Color de la sombra de «grand theft auto» y del timer, y acento del juego en
los chips del lineup y las barras:

| id | Color | Origen |
|---|---|---|
| `gta3` | `#F2C230` amarillo taxi de Liberty City | propuesta |
| `vc` | `#E876A9` rosa | icono |
| `sa` | `#2E9B3E` verde Grove Street | propuesta |
| `gta4` | `#6E7F8F` gris acero | propuesta |
| `gta5` | `#3F681A` verde oscuro | icono |
| `gta6` | `#FF8A3D` naranja atardecer | propuesta |
| `lcs` | `#CB1F27` rojo | icono |
| `vcs` | `#3C95B5` azul | carátula |
| `ctw` | `#D35E22` naranja | icono |
| `tlad` | `#355E75` azul petróleo | carátula |
| `tbogt` | `#673282` morado | carátula |
| `gta2` | `#B02B31` rojo | icono |
| `gta1` | `#B94C3E` rojo teja | carátula |
| `london69` | `#244780` azul | icono |
| `advance` | `#00893A` verde | icono |

Los colores se pueden retocar desde el panel (§6). Ojo con `gta5`: el verde oscuro se distingue poco
sobre escenas oscuras; si en directo se pierde, la alternativa es `#4D791C`, el verde del icono.

### 4.4 Modelo de datos de un tema

```js
theme: {
  icon: 'icons/gta6.png',          // imagen, a la derecha de «grand theft auto»
  color: '#FF8A3D',                // sombra de «grand theft auto» y del timer + acento del lineup
}
// Común a todos los juegos (elegido en compare-layout.html):
look: {
  title: { layout: 'stack', shadow: { blur: 3, offset: 7 } },     // 'line' | 'stack'
  timer: { size: 300, colorShadow: true },
}
```

- Pricedown se detecta midiéndola (canvas). Si no está instalada, el panel avisa en vez de caer en Arial.
  Si algún día el overlay corre en otro PC, `tools/embed-fonts.mjs` puede embeberla.
- Los dígitos del timer van en celdas de ancho fijo para que no bailen, porque Pricedown no tiene `tnum`.

---

## 5. Composición del overlay

Hay **dos layouts**, y en el panel se elige cuál usa cada fase:

| Layout | Fases por defecto | Contenido |
|---|---|---|
| `full` (centrado y grande) | `idle`, `break`, `ready`, `finished` | Nombre de la maratón · «grand theft auto» + icono · timer · línea de estado («A continuación: X») · lineup |
| `compact` (en un borde) | `session` | «grand theft auto» + icono, el timer, y el nombre corto de la maratón en pequeño. Lineup oculto o en versión mini |

Durante la sesión el overlay va **encima del gameplay**, así que no puede tapar el HUD del juego.
**Por defecto va en el centro del borde derecho**, y la posición se irá ajustando en directo. En el panel
se elige entre las 4 esquinas y los centros de los bordes izquierdo y derecho, más un desplazamiento
fino en X/Y y una escala. Cada juego puede tener su propia posición, porque el HUD cambia de un juego
a otro (en V e IV la parte derecha suele estar libre; en SA el HUD ocupa arriba a la derecha).

**Lineup:** una fila de chips con el icono de cada juego, en tres estados:
jugado (✔, atenuado) · actual (resaltado con el color del juego) · pendiente.

**Iconos anchos:** algunos son mucho más anchos que altos («The Ballad of Gay Tony», «Liberty City
Stories»). El icono va a altura fija con un ancho máximo; si lo supera, se reduce hasta caber. Nunca
se recorta.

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
6. **Temas:** vista previa de cualquier juego **dentro del panel** (no en el stage, que en la vista
   inline sale al aire), con su icono y su color, que se puede retocar. También avisa si falta un icono
   o si Pricedown no se está viendo.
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
| **1a. Referencias y fuentes** ✅ hecho | Carátulas y capturas en `references/gta/`, comparador `compare-fonts.html`, `tools/embed-fonts.mjs` | Decidido: solo Pricedown |
| **1b. Iconos y composición** ✅ hecho | Logos oficiales, `tools/extract-gta-icons.mjs` → `icons/`, comparador `compare-layout.html` | ✅ Disposición, sombra y colores elegidos (§4) |
| **1c. Laboratorio de temas** ✅ hecho | `?demo=themes` en el propio overlay: todos los juegos con lo elegido | Visto bueno final sobre el overlay real |
| **2. Núcleo** ✅ hecho | Máquina de estados + `resolve()` + transporte + persistencia, con tema neutral | Prueba con duraciones cortas (sesión de 1 min, pausa de 20 s): refrescar en cada fase retoma bien |
| **3. Lineup y layouts** ✅ hecho | Editor de catálogo, chips, `full`/`compact`, «A continuación» | Recorrido completo de 3 juegos con duraciones cortas |
| **4. Temas y animaciones** ✅ hecho, falta verlo en OBS | Temas aplicados por fase, fundido, banner de fin de sesión, ajuste del título | Verlo en OBS real: recorte inline + vista `?panel=off` con el dock |
| **5. Ensayo general** ⏳ pendiente (tú, en OBS) | Maratón simulada completa con duraciones cortas en OBS | Sin saltos ni desincronías; cerrar y reabrir OBS a mitad de maratón retoma bien |

---

## 10. Criterios de aceptación

Verificados con `node tools/test-gta-marathon.mjs` (reloj simulado de Playwright) y capturas; los
que dependen de OBS quedan para el ensayo.

- [x] Con hora objetivo 21:00, a las 20:47:30 el overlay muestra «EMPIEZA EN 12:30».
- [x] Al acabar los 60:00 la pausa empieza sola, sin intervención; al acabar la pausa queda en
      «PREPARADOS» y **no** arranca hasta que pulsas.
- [x] Al acabar el último juego no hay pausa: pasa directamente a «¡MARATÓN COMPLETADA!».
- [x] Si refrescas el Browser Source a mitad de una sesión, el timer sigue en el mismo segundo.
- [x] Si cierras OBS 8 minutos con 3 minutos de sesión por delante y lo vuelves a abrir, aparece
      `ready` con el siguiente juego.
- [x] Cada juego se ve con su icono y su color. Si falta un icono o Pricedown, el panel avisa.
- [x] La vista previa de temas del panel nunca aparece en el stage.
- [x] Todo funciona sin internet (el archivo no referencia ninguna URL externa: solo Pricedown instalada e iconos locales).

---

## 11. Preguntas abiertas

1. **Posición del `compact`:** centro del borde derecho para empezar; se ajusta probando cada juego.
2. **Fuera de la v1:** controlar la maratón desde `own_stream_portal` (botones en el móvil). Hace falta
   un canal deck → overlay; por ejemplo, que el overlay consulte el servidor del deck en `localhost:8420`.

### Resueltas el 2026-11-26

- Referencias: las recopilé yo, en `references/gta/` (no van al repo, ver [SOURCES.md](../references/gta/SOURCES.md)).
- Nombre: «MARATÓN SAGA GTA — Desde GTA III a GTA VI»; versión corta «MARATÓN SAGA GTA».
- Alcance: el lineup por defecto es de GTA III a GTA VI.
- Tipografía: solo Pricedown. Se descartan las fuentes distintas por juego; la identidad la dan el
  icono oficial y la sombra de color de «grand theft auto». El timer pasa a ser lo más grande.
- Composición y colores: elegidos en `compare-layout.html` (§4.1 y §4.3).
- Icono de GTA V: el emblema de Fandom, que aportaste en `.webp`.

---

## 12. Sonido (implementado · 2026-11-26)

Requisito añadido después de la v1: que la fuente de OBS tenga sonido propio, **solo lo justo**, y que el
panel permita probarlo para ajustar el nivel en el mezclador de OBS. Las opciones se escucharon en
[`references/gta/compare-sounds.html`](../references/gta/compare-sounds.html) (sintetizadas y originales de
los juegos).

### 12.1 Elegido

Volumen general **50 %**; cada momento al **75 %**. Todos los sonidos son originales de los juegos
(`references/gta/sounds/`, local, ver SOURCES.md).

| Momento | Cuándo | Sonido |
|---|---|---|
| Aviso | Apagado (si se activa: 1, 2 o 5 min antes del final de la hora) | El busca o el móvil del juego que se juega |
| Cuenta final | Últimos **10 s** de la hora, uno por segundo | Clic del menú de IV; el último, el paquete oculto de VC |
| Hora completada | Al acabar la hora, con el banner | **El «misión superada» del juego que termina** (LCS y VCS con los suyos; episodios y CTW → IV); VI y los 2D → el de San Andreas |
| Fin de la pausa | Últimos 3 s de la pausa + cero; **también al llegar la hora de inicio** | 3-2-1 con el clic de IV y el cambio de personaje de V a cero |
| Empieza un juego | Al pulsar «Iniciar» (también el primero) | «Ah shit, here we go again» (CJ) |
| Maratón completada | 7 s después del «misión superada» del último juego | Tema de GTA IV, 12 s con fundido |

Con la pausa de emergencia o el sonido silenciado no suena nada.

### 12.2 Cómo funciona

- **Solo suena el overlay que está en OBS** (vista inline o `?panel=off`), nunca el panel suelto
  (`?control=1`), para no oírse doble ni fuera del mezclador. `?sound=off` apaga el sonido de una copia
  concreta (por ejemplo, una vista inline abierta en el navegador mientras OBS también la tiene).
- **Cada sonido se deduce del estado resuelto con su instante exacto** (`soundCues`) y se programa al
  milisegundo cuando falta menos de 1,2 s, así que la cuenta lleva un ritmo regular. Un sonido cuyo
  instante pasó hace más de 1,5 s no se reproduce: refrescar la fuente o reabrir OBS **no repite** nada.
  Pausar, sumar o restar minutos o saltar cancela lo que estaba programado.
- **«Probar» viaja por el estado** (`soundTest`) y suena en el overlay, o sea, **por la fuente de OBS**.
- Los archivos se reproducen con `<audio>` (en `file://` un `MediaElementSource` de Web Audio sale mudo
  por CORS); el tono de prueba es Web Audio. En un navegador normal, el overlay necesita un clic antes de
  poder sonar (en OBS no): el panel lo avisa con el estado que el display le reporta.
- **OBS**: en la Browser Source hay que marcar **«Controlar el audio mediante OBS»**; aparece en el
  mezclador como una fuente más.
- **Riesgo en directo:** las melodías de Rockstar pueden provocar avisos de copyright en Twitch o
  Content ID en los VOD de YouTube; los efectos cortos mucho menos.

### 12.3 Panel: sección «Sonido»

- Activado / silenciado y volumen general.
- Por momento: sí/no, volumen, **▶ Probar** y sus opciones (antelación del aviso, segundos de la cuenta,
  también a la hora de inicio).
- «Probar como»: el juego con el que se prueban el aviso y la hora completada.
- **▶ Simular final de una hora**, **▶ Tono de prueba (5 s)** a nivel constante y **■ Parar**.
- Diagnóstico: si falta algún audio, y si el display puede reproducir.

### 12.4 Verificación

`node tools/test-gta-marathon-sound.mjs`: 3-2-1 a la hora de inicio, CJ al iniciar, 9 clics + paquete +
«misión superada» del juego al acabar la hora, nada al refrescar en la pausa, 3-2-1 una sola vez al final
de la pausa, silencio en pausa y silenciado, tema de IV al terminar, y «Probar» desde el dock suena en el
display y nunca en el dock.
