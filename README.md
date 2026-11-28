# SNDN Contabilidad

App web interna de **SNDN Works** para dejar de usar el Excel:

1. **Presupuestos**: calcula costes y precio de cada pieza con las mismas fórmulas de
   `Calculadora Impresión 3D.xlsx` y genera la propuesta para el cliente (imprimible / PDF).
2. **Gastos e ingresos**: registro rápido de cada movimiento, asignado a Manu o Hugo y a una
   cuenta ("Revolut Hugo", "Imagin Manu"…). Se puede subir la foto del ticket o la factura en PDF
   y la app rellena los campos sola.
3. **Producción**: cola de impresión de la única impresora, calendario con la capacidad libre
   de cada día, previsión de cuándo termina cada pedido frente a su fecha de entrega, simulador
   para pedidos nuevos y registro de lo impreso, fallos y paradas.
4. **Informes**: pérdidas y ganancias y cash flow mensuales con gráficos, saldo por cuenta,
   balance entre socios e IVA por trimestre.

## Stack

| Pieza | Elección | Por qué |
|---|---|---|
| Framework | Next.js 16 (App Router, Server Actions) + TypeScript | Se despliega en Vercel sin configurar nada |
| Base de datos | **Supabase** (PostgreSQL) | Ver abajo |
| Ficheros | Supabase Storage (bucket privado `recibos`) | Tickets y facturas junto a los datos |
| Lectura de tickets | API de Claude (`claude-opus-5-5`) | Lee fotos y PDF y devuelve datos estructurados |
| Gráficos | Recharts | |
| Estilos | Tailwind CSS 4, tipografía Outfit, colores de la marca SNDN | |

### ¿Por qué Supabase y no MongoDB?

- **La contabilidad es relacional**: sumas por mes, por categoría, por cuenta. SQL lo hace
  mejor y con importes exactos (`numeric`), sin errores de redondeo.
- **Incluye almacenamiento de archivos** (tickets y facturas). Con MongoDB Atlas habría que
  añadir otro servicio.
- **Plan gratuito suficiente**: 500 MB de base de datos y 1 GB de archivos. Son años de tickets.
- Pega: los proyectos gratuitos se **pausan tras 7 días sin uso**. La app lo evita con una
  llamada diaria desde Vercel Cron (`/api/cron/keepalive`).

## Desarrollo en local

```bash
npm install
npm run dev        # http://localhost:3000
```

Sin variables de entorno la app funciona igual, guardando los datos en `.data/db.json`
(ignorado por git). Solo para probar: los datos reales van en Supabase.

Otros comandos:

```bash
npm test           # motor de costes (contra el Excel) y planificador de producción
npm run typecheck
npm run lint
npm run build
```

## Despliegue (Supabase + Vercel)

### 1. Supabase

1. Crea un proyecto en [supabase.com](https://supabase.com) en una región europea (el de SNDN está en **eu-west-1, Irlanda**;
   Vercel está configurado en `dub1`, Dublín, para estar al lado).
2. **SQL Editor → New query**: ejecuta en orden los archivos de `supabase/migrations/`
   (`0001_init.sql`, `0002_production.sql`). Crean las tablas, activan la seguridad (RLS) y el
   bucket privado `recibos`. *(En el proyecto de SNDN ya están aplicadas.)*
3. **Project Settings → API**: copia la *Project URL* y la clave **secret** (`sb_secret_…`, o la
   antigua `service_role`).

### 2. Vercel

1. **Add New → Project**, importa el repositorio `manusandinm/SNDNcontabilidad`.
2. En **Environment Variables** añade las variables de `.env.example`:

   | Variable | Valor |
   |---|---|
   | `APP_PASSWORD` | La contraseña que usaréis Manu y Hugo para entrar |
   | `SESSION_SECRET` | Texto largo aleatorio (`node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`) |
   | `SUPABASE_URL` | Project URL de Supabase |
   | `SUPABASE_SECRET_KEY` | Clave secreta de Supabase |
   | `ANTHROPIC_API_KEY` | Opcional: clave de [console.anthropic.com](https://console.anthropic.com) para leer tickets |
   | `CRON_SECRET` | Texto aleatorio; protege la llamada diaria que mantiene Supabase activo |

3. **Deploy**.

> En Vercel la app **exige** contraseña y Supabase: si faltan, muestra el aviso en lugar de abrirse.

### Coste

- Vercel Hobby y Supabase Free: 0 €.
- Lectura de tickets con Claude: del orden de 1–2 céntimos por ticket. Sin `ANTHROPIC_API_KEY`
  los tickets se adjuntan igual y los campos se rellenan a mano.

## Seguridad

- Acceso con contraseña compartida y cookie de sesión firmada (HMAC, 30 días). Cada Server
  Action vuelve a comprobar la sesión.
- Las tablas de Supabase tienen RLS activado **sin políticas**: solo el servidor, con la clave
  secreta, puede leer o escribir. La clave secreta nunca llega al navegador.
- Los tickets se sirven a través de `/api/recibos/…` solo con sesión iniciada.

## Cómo se calcula un presupuesto

Fórmulas de `Calculadora Impresión 3D.xlsx` (hoja *Costes Rubi*), en `src/lib/costing.ts`:

```
material      = precio €/kg × kg por unidad                 (15 €/kg por defecto)
electricidad  = horas × 0,15 €/kWh × 0,2 kW
amortización  = horas × 500 € / (1 año × 330 días × 14 h)
base          = material + electricidad + amortización
fallos        = base × 10 %
desgaste      = (electricidad + amortización) × 2 %
impresión/ud  = base + fallos + desgaste

mano de obra  = (horas de diseño + minutos de montaje/ud × uds / 60) × 10 €/h
packaging     = 2 € + 0,10 € × uds
coste total   = impresión/ud × uds + mano de obra + extras + packaging
precio/ud     = coste total / uds × (1 + margen)               (margen 100 % = el doble)
```

Todos los parámetros se cambian en **Ajustes**. Cada presupuesto guarda una copia de los
ajustes con los que se creó, así que cambiar el precio del filamento no altera presupuestos ya enviados.

`npm test` comprueba que el resultado coincide al céntimo con el Excel.

## Cómo funciona la producción

Flujo de un pedido: **presupuesto → aceptado → producción (con fecha de entrega comprometida)
→ imprimiendo → impreso → entregado (fecha real)**.

- **Capacidad**: la franja de impresión (8:00–23:00 por defecto) y los días de la semana se
  cambian en **Ajustes → Producción**. Con una sola impresora son 15 h al día.
- **Plan** (`src/lib/planner.ts`): reparte las horas pendientes de cada trabajo, en el orden de
  la cola, sobre las horas libres de cada día. Un pedido grande se reparte en varios días (son
  varias placas). Los trabajos nuevos se colocan según su fecha de entrega; con las flechas se
  cambia la prioridad.
- **Se recalcula solo desde "ahora"**: si un día no se imprimió lo previsto, lo pendiente pasa a
  los días siguientes. Por eso conviene registrar lo impreso (botón **Hecho** en el plan del día).
- **Incidencias**: *Impresora no disponible* quita horas de capacidad de un día (también en el
  futuro: vacaciones, mantenimiento); *Fallo de impresión* queda anotado y no descuenta horas,
  porque hay que reimprimir; *Nota* para el historial.
- **Simulador**: dadas unas horas y una fecha, dice cuándo estaría el pedido al final de la cola
  y colándolo por fecha, y qué otros pedidos se retrasarían.
- Al pasar un presupuesto a producción se proponen sus horas de impresión con el margen de
  fallos de sus ajustes (10 % por defecto).

## Estructura

```
src/
  app/(app)/            páginas: resumen, presupuestos, movimientos, informes, ajustes
  app/actions/          Server Actions (guardar, borrar, subir tickets, login)
  app/api/              recibos (descarga protegida) y cron keepalive
  lib/costing.ts        motor de costes
  lib/reports.ts        PyG, cash flow, socios, IVA
  lib/planner.ts        planificador de la cola de impresión
  lib/receipt.ts        lectura de tickets con Claude
  lib/db/               almacenamiento: Supabase o JSON local
  proxy.ts              control de acceso
supabase/migrations/    esquema SQL
tests/                  pruebas del motor de costes y del planificador
```
