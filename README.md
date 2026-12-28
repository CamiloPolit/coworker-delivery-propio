# CoWorker · Delivery propio

Prototipo de una página de delivery propia para restaurantes que usan CoWorker. El comensal pide y paga directo, y el pedido entra a caja y cocina sin que nadie lo vuelva a digitar.

## Cómo correrlo

Requiere Node 22.13 o superior.

```bash
npm install
npm run dev
```

Abre <http://localhost:3100/demo>: muestra las tres pantallas juntas. La base SQLite se crea sola con datos de prueba; si algo se enreda, usa `npm run datos:reiniciar` y vuelve a iniciar.

```bash
npm test
```

### Uber Direct (opcional)

Sin credenciales, el reparto se simula y avanza con botones. Para usar el sandbox real:

1. Crea una cuenta en <https://direct.uber.com> y copia las credenciales de prueba desde *Management → Developer*.
2. Copia `.env.example` como `.env.local` y complétalo.
3. Ejecuta `npm run uber:probar`: hace una cotización real y muestra la tarifa sin convertir.
4. Reinicia `npm run dev`. Robo Courier, el repartidor de prueba de Uber, completa cada entrega solo, en unos tres minutos.

En modo de prueba, Uber no siempre tiene repartidores: depende de la zona y la hora. Para volver al reparto simulado sin borrar las credenciales, usa `REPARTO=simulado` en `.env.local`.

## Actores

| Actor | Qué hace | Por qué está |
| --- | --- | --- |
| Comensal | Elige, cotiza el envío, paga y sigue el pedido | Origina la venta |
| Caja | Acepta, o rechaza y reembolsa. Resuelve los pedidos sin repartidor | Protege al local cuando falta un producto o la cocina está saturada |
| Cocina | Prepara y marca listo | Su aviso pide al repartidor |
| Repartidor | Retira y entrega | Cierra el despacho. Es de Uber y usa su propia app, así que no tiene pantalla aquí |

Caja abre **Despachos** desde su propia pantalla para ver qué falta por retirar y qué va en camino. Tiene su propia dirección, así que un local grande puede dejarla fija en otro equipo de la misma red. Con el reparto simulado, ahí están los botones que hacen de repartidor.

```text
pendiente de pago → pagado → aceptado → en preparación → listo → en camino → entregado
```

| Desde | También puede pasar a |
| --- | --- |
| Pendiente de pago | Pago fallido, que se puede reintentar |
| Pagado | Rechazado, con reembolso |
| Aceptado o en preparación | Cancelado, con reembolso |
| Listo | Entregado, si es retiro. Cancelado, si no hay repartidor |
| En camino | Entrega fallida, que termina entregada en el local o cancelada |

## Decisiones principales

- **Se paga antes de llegar a caja.** El restaurante solo ve pedidos pagados, y si rechaza uno se reembolsa. El total lo calcula el servidor.
- **La boleta se emite cuando caja acepta.** Así un rechazo solo requiere un reembolso. Es un supuesto por validar con TUU y el SII.
- **El repartidor se pide cuando la comida está lista.** Se vuelve a cotizar en ese momento, y el restaurante asume la diferencia ([detalle](docs/adr/0001-cotizar-el-despacho-dos-veces.md)).
- **Ningún pedido pagado queda sin salida si falla el reparto.** Caja puede pedir otro repartidor, pasarlo a retiro o cancelarlo. Lo que falle, como un reembolso, queda a la vista para reintentarlo.
- **Uber Direct es real, en modo de prueba.** TUU y la boleta son simulados. Sin credenciales de Uber, el reparto también se simula.
- **SQLite, para correr sin instalar nada más.** En producción usaría Postgres, y avisos automáticos de Uber en vez de consultarlo cada pocos segundos.

Los términos del negocio están en [GLOSSARY.md](GLOSSARY.md).

## Qué quedó fuera

- **Conexión con CoWorker:** los platos y precios son datos de prueba, y caja y cocina son pantallas propias.
- **Horario y tiempo máximo de espera:** se puede pagar con el local cerrado, y si caja no responde el pedido queda esperando.
- **Doble cobro:** si la pasarela avisara un segundo cobro del mismo pedido, no se devuelve solo.
- **Zonas por restaurante:** las comunas con despacho son siete y están fijas en el código.
- **Anular en Uber:** si Uber no responde y caja cancela, el reparto podría quedar creado allá.
- **Login:** las pantallas internas no están protegidas, así que es solo para uso local.

## Uso de IA

En el prototipo usé Claude Code para escribir el código y los tests, y para revisarlos. Yo definí el alcance, cuestioné las propuestas y probé el resultado.

**Lo que cambié**

- **Uber Direct:** proponía una tarifa simulada; pedí integrar la API real de prueba.
- **Despachos:** había creado una pantalla para el repartidor. La llevé a caja, porque el repartidor es de Uber y no del local.
- **Idioma:** había dejado el chino solo en la carta y cocina; pedí ponerlo también en las demás pantallas.
- **Base de datos:** evalué Supabase y me quedé con SQLite, porque sin login no aportaba lo suficiente.

**Lo que hubo que corregir**

- Caja podía cambiar de pedido sola y hacer que se cerrara el equivocado.
- Un pedido sin repartidor quedaba sin salida.
- La documentación de Uber no aclara la unidad de la tarifa en pesos chilenos; se comprobó contra su API de prueba.

**Cómo lo verifiqué:** 41 tests, pruebas en el navegador y varias revisiones con agentes sin contexto previo, para que criticaran el código y no lo justificaran.

Falta que un hablante nativo revise los textos en chino.

## Tiempo

| Etapa | Tiempo |
| --- | --- |
| Análisis: matriz y elección | 3 h |
| Diseño del prototipo (qué construir y cómo) | 1 h |
| Desarrollo del prototipo | 2 h 30 min |
| README y preparación de la presentación | 1 h 30 min aprox. |
| **Total** | **8 h aprox.** |
